package ai.jarvis.developer

import ai.jarvis.core.security.KeyVault
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withContext
import okhttp3.Call
import okhttp3.Callback
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import okhttp3.Response
import org.json.JSONArray
import org.json.JSONObject
import java.io.IOException
import java.util.Base64
import java.util.concurrent.TimeUnit
import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException

data class GitHubRepoSummary(
    val fullName: String,
    val description: String,
    val defaultBranch: String,
    val isPrivate: Boolean,
    val stars: Int,
    val openIssues: Int,
    val pushedAt: String
)

data class GitHubBranchInfo(val name: String, val commitSha: String, val protectedBranch: Boolean)

data class GitHubContentEntry(
    val name: String,
    val path: String,
    val type: String, // "file" | "dir"
    val sha: String,
    val sizeBytes: Long
)

data class GitHubFileContent(
    val path: String,
    val sha: String,
    val content: String
)

data class GitHubPullRequestInfo(
    val number: Int,
    val title: String,
    val state: String,
    val headRef: String,
    val baseRef: String,
    val htmlUrl: String
)

data class GitHubWorkflowRunInfo(
    val id: Long,
    val name: String,
    val branch: String,
    val status: String,
    val conclusion: String,
    val updatedAt: String,
    val htmlUrl: String
)

data class GitHubArtifactInfo(
    val id: Long,
    val name: String,
    val sizeBytes: Long,
    val expired: Boolean,
    val createdAt: String
)

sealed interface GitHubResult<out T> {
    data class Ok<T>(val value: T) : GitHubResult<T>
    data class Err(val message: String, val statusCode: Int = 0) : GitHubResult<Nothing>
}

/**
 * Real GitHub REST API v3 client for authorized Developer Mode.
 * - Uses user-supplied fine-grained PAT encrypted in Android Keystore (never logged).
 * - Protects main/master from accidental direct commits.
 * - Never fabricates repository, PR, Actions, or artifact data.
 */
class DeveloperGitHubClient(
    private val keyVault: KeyVault,
    private val client: OkHttpClient = defaultClient()
) {
    private fun patOrEmpty(): String = keyVault.getGithubPat().trim()

    private fun buildRequest(url: String, method: String = "GET", jsonBody: String? = null): Request {
        val builder = Request.Builder()
            .url(url)
            .addHeader("Accept", "application/vnd.github+json")
            .addHeader("X-GitHub-Api-Version", "2022-11-28")
            .addHeader("User-Agent", "JARVIS-AI-Android")
        val pat = patOrEmpty()
        if (pat.isNotBlank()) {
            builder.addHeader("Authorization", "Bearer $pat")
        }
        when (method) {
            "POST" -> builder.post((jsonBody ?: "{}").toRequestBody(JSON_MEDIA_TYPE))
            "PUT" -> builder.put((jsonBody ?: "{}").toRequestBody(JSON_MEDIA_TYPE))
            else -> builder.get()
        }
        return builder.build()
    }

    private suspend fun execute(request: Request): GitHubResult<String> = withContext(Dispatchers.IO) {
        try {
            val (code, body) = suspendCancellableCoroutine<Pair<Int, String>> { cont ->
                val call = client.newCall(request)
                cont.invokeOnCancellation { call.cancel() }
                call.enqueue(object : Callback {
                    override fun onFailure(call: Call, e: IOException) {
                        if (!cont.isCancelled) cont.resumeWithException(e)
                    }
                    override fun onResponse(call: Call, response: Response) {
                        response.use { res ->
                            val text = runCatching { res.body?.string().orEmpty() }.getOrDefault("")
                            if (!cont.isCancelled) cont.resume(res.code to text)
                        }
                    }
                })
            }
            if (code in 200..299) {
                GitHubResult.Ok(body)
            } else {
                GitHubResult.Err(classifyStatus(code), code)
            }
        } catch (io: IOException) {
            GitHubResult.Err("Network error talking to GitHub (${io.javaClass.simpleName}).")
        } catch (e: Exception) {
            GitHubResult.Err("GitHub request failed (${e.javaClass.simpleName}).")
        }
    }

    suspend fun getRepository(owner: String, repo: String): GitHubResult<GitHubRepoSummary> {
        val (o, r) = sanitizeOwnerRepo(owner, repo) ?: return GitHubResult.Err("Invalid owner/repo format.")
        return when (val res = execute(buildRequest("$API_BASE/repos/$o/$r"))) {
            is GitHubResult.Err -> res
            is GitHubResult.Ok -> runCatching {
                val j = JSONObject(res.value)
                GitHubResult.Ok(
                    GitHubRepoSummary(
                        fullName = j.optString("full_name", "$o/$r"),
                        description = j.optString("description", ""),
                        defaultBranch = j.optString("default_branch", "main"),
                        isPrivate = j.optBoolean("private", false),
                        stars = j.optInt("stargazers_count", 0),
                        openIssues = j.optInt("open_issues_count", 0),
                        pushedAt = j.optString("pushed_at", "")
                    )
                )
            }.getOrElse { GitHubResult.Err("Failed to parse repository JSON.") }
        }
    }

    suspend fun listBranches(owner: String, repo: String): GitHubResult<List<GitHubBranchInfo>> {
        val (o, r) = sanitizeOwnerRepo(owner, repo) ?: return GitHubResult.Err("Invalid owner/repo format.")
        return when (val res = execute(buildRequest("$API_BASE/repos/$o/$r/branches?per_page=50"))) {
            is GitHubResult.Err -> res
            is GitHubResult.Ok -> runCatching {
                val arr = JSONArray(res.value)
                val list = buildList {
                    for (i in 0 until arr.length()) {
                        val j = arr.getJSONObject(i)
                        add(
                            GitHubBranchInfo(
                                name = j.optString("name"),
                                commitSha = j.optJSONObject("commit")?.optString("sha").orEmpty().take(12),
                                protectedBranch = j.optBoolean("protected", false)
                            )
                        )
                    }
                }
                GitHubResult.Ok(list)
            }.getOrElse { GitHubResult.Err("Failed to parse branches JSON.") }
        }
    }

    suspend fun listContents(
        owner: String,
        repo: String,
        path: String,
        ref: String = "main"
    ): GitHubResult<List<GitHubContentEntry>> {
        val (o, r) = sanitizeOwnerRepo(owner, repo) ?: return GitHubResult.Err("Invalid owner/repo format.")
        val cleanPath = path.trim().trimStart('/')
        val url = "$API_BASE/repos/$o/$r/contents/$cleanPath?ref=$ref"
        return when (val res = execute(buildRequest(url))) {
            is GitHubResult.Err -> res
            is GitHubResult.Ok -> runCatching {
                val trimmed = res.value.trim()
                val arr = if (trimmed.startsWith("[")) JSONArray(trimmed) else JSONArray().put(JSONObject(trimmed))
                val items = buildList {
                    for (i in 0 until arr.length()) {
                        val j = arr.getJSONObject(i)
                        add(
                            GitHubContentEntry(
                                name = j.optString("name"),
                                path = j.optString("path"),
                                type = j.optString("type", "file"),
                                sha = j.optString("sha"),
                                sizeBytes = j.optLong("size", 0L)
                            )
                        )
                    }
                }.sortedWith(compareBy({ it.type != "dir" }, { it.name.lowercase() }))
                GitHubResult.Ok(items)
            }.getOrElse { GitHubResult.Err("Failed to parse contents JSON.") }
        }
    }

    suspend fun getFile(
        owner: String,
        repo: String,
        path: String,
        ref: String = "main"
    ): GitHubResult<GitHubFileContent> {
        val (o, r) = sanitizeOwnerRepo(owner, repo) ?: return GitHubResult.Err("Invalid owner/repo format.")
        val cleanPath = path.trim().trimStart('/')
        val url = "$API_BASE/repos/$o/$r/contents/$cleanPath?ref=$ref"
        return when (val res = execute(buildRequest(url))) {
            is GitHubResult.Err -> res
            is GitHubResult.Ok -> runCatching {
                val j = JSONObject(res.value)
                val encoded = j.optString("content", "").replace("\n", "").replace("\r", "")
                val decoded = if (encoded.isNotEmpty()) {
                    String(Base64.getDecoder().decode(encoded), Charsets.UTF_8)
                } else ""
                GitHubResult.Ok(
                    GitHubFileContent(
                        path = j.optString("path", cleanPath),
                        sha = j.optString("sha"),
                        content = decoded
                    )
                )
            }.getOrElse { GitHubResult.Err("Failed to decode file from GitHub.") }
        }
    }

    suspend fun createBranch(
        owner: String,
        repo: String,
        newBranch: String,
        baseBranchSha: String
    ): GitHubResult<String> {
        if (patOrEmpty().isBlank()) return GitHubResult.Err("GitHub PAT required to create branches.")
        val (o, r) = sanitizeOwnerRepo(owner, repo) ?: return GitHubResult.Err("Invalid owner/repo format.")
        val cleanBranch = newBranch.trim()
        if (cleanBranch.isBlank() || cleanBranch.contains("..")) return GitHubResult.Err("Invalid branch name.")
        val payload = JSONObject()
            .put("ref", "refs/heads/$cleanBranch")
            .put("sha", baseBranchSha)
            .toString()
        return when (val res = execute(buildRequest("$API_BASE/repos/$o/$r/git/refs", "POST", payload))) {
            is GitHubResult.Err -> res
            is GitHubResult.Ok -> GitHubResult.Ok(cleanBranch)
        }
    }

    suspend fun putFile(
        owner: String,
        repo: String,
        path: String,
        content: String,
        commitMessage: String,
        branch: String,
        expectedSha: String? = null,
        allowDirectMainPush: Boolean = false
    ): GitHubResult<String> {
        if (patOrEmpty().isBlank()) return GitHubResult.Err("GitHub PAT required to commit changes.")
        if (isProtectedMainBranch(branch) && !allowDirectMainPush) {
            return GitHubResult.Err("Direct push to '$branch' is blocked by safety policy. Use a feature branch or confirm explicitly.")
        }
        val (o, r) = sanitizeOwnerRepo(owner, repo) ?: return GitHubResult.Err("Invalid owner/repo format.")
        val cleanPath = path.trim().trimStart('/')
        val encoded = Base64.getEncoder().encodeToString(content.toByteArray(Charsets.UTF_8))
        val payload = JSONObject().apply {
            put("message", commitMessage.trim().ifBlank { "Update $cleanPath via JARVIS AI Developer Mode" })
            put("content", encoded)
            put("branch", branch.trim())
            if (!expectedSha.isNullOrBlank()) put("sha", expectedSha)
        }.toString()

        return when (val res = execute(buildRequest("$API_BASE/repos/$o/$r/contents/$cleanPath", "PUT", payload))) {
            is GitHubResult.Err -> res
            is GitHubResult.Ok -> runCatching {
                val commitSha = JSONObject(res.value).optJSONObject("commit")?.optString("sha").orEmpty().take(12)
                GitHubResult.Ok(commitSha.ifBlank { "committed" })
            }.getOrElse { GitHubResult.Ok("committed") }
        }
    }

    suspend fun listPullRequests(owner: String, repo: String): GitHubResult<List<GitHubPullRequestInfo>> {
        val (o, r) = sanitizeOwnerRepo(owner, repo) ?: return GitHubResult.Err("Invalid owner/repo format.")
        return when (val res = execute(buildRequest("$API_BASE/repos/$o/$r/pulls?state=all&per_page=20"))) {
            is GitHubResult.Err -> res
            is GitHubResult.Ok -> runCatching {
                val arr = JSONArray(res.value)
                GitHubResult.Ok(buildList {
                    for (i in 0 until arr.length()) {
                        val j = arr.getJSONObject(i)
                        add(
                            GitHubPullRequestInfo(
                                number = j.optInt("number"),
                                title = j.optString("title"),
                                state = j.optString("state"),
                                headRef = j.optJSONObject("head")?.optString("ref").orEmpty(),
                                baseRef = j.optJSONObject("base")?.optString("ref").orEmpty(),
                                htmlUrl = j.optString("html_url")
                            )
                        )
                    }
                })
            }.getOrElse { GitHubResult.Err("Failed to parse pull requests JSON.") }
        }
    }

    suspend fun createPullRequest(
        owner: String,
        repo: String,
        title: String,
        body: String,
        headBranch: String,
        baseBranch: String = "main"
    ): GitHubResult<GitHubPullRequestInfo> {
        if (patOrEmpty().isBlank()) return GitHubResult.Err("GitHub PAT required to create Pull Requests.")
        val (o, r) = sanitizeOwnerRepo(owner, repo) ?: return GitHubResult.Err("Invalid owner/repo format.")
        val payload = JSONObject()
            .put("title", title.trim())
            .put("body", body.trim())
            .put("head", headBranch.trim())
            .put("base", baseBranch.trim())
            .toString()
        return when (val res = execute(buildRequest("$API_BASE/repos/$o/$r/pulls", "POST", payload))) {
            is GitHubResult.Err -> res
            is GitHubResult.Ok -> runCatching {
                val j = JSONObject(res.value)
                GitHubResult.Ok(
                    GitHubPullRequestInfo(
                        number = j.optInt("number"),
                        title = j.optString("title"),
                        state = j.optString("state"),
                        headRef = headBranch,
                        baseRef = baseBranch,
                        htmlUrl = j.optString("html_url")
                    )
                )
            }.getOrElse { GitHubResult.Err("Failed to parse created PR JSON.") }
        }
    }

    suspend fun listWorkflowRuns(owner: String, repo: String): GitHubResult<List<GitHubWorkflowRunInfo>> {
        val (o, r) = sanitizeOwnerRepo(owner, repo) ?: return GitHubResult.Err("Invalid owner/repo format.")
        return when (val res = execute(buildRequest("$API_BASE/repos/$o/$r/actions/runs?per_page=15"))) {
            is GitHubResult.Err -> res
            is GitHubResult.Ok -> runCatching {
                val runs = JSONObject(res.value).optJSONArray("workflow_runs") ?: JSONArray()
                GitHubResult.Ok(buildList {
                    for (i in 0 until runs.length()) {
                        val j = runs.getJSONObject(i)
                        add(
                            GitHubWorkflowRunInfo(
                                id = j.optLong("id"),
                                name = j.optString("name"),
                                branch = j.optString("head_branch"),
                                status = j.optString("status"),
                                conclusion = j.optString("conclusion").ifBlank { "pending" },
                                updatedAt = j.optString("updated_at"),
                                htmlUrl = j.optString("html_url")
                            )
                        )
                    }
                })
            }.getOrElse { GitHubResult.Err("Failed to parse workflow runs JSON.") }
        }
    }

    suspend fun listArtifacts(owner: String, repo: String): GitHubResult<List<GitHubArtifactInfo>> {
        val (o, r) = sanitizeOwnerRepo(owner, repo) ?: return GitHubResult.Err("Invalid owner/repo format.")
        return when (val res = execute(buildRequest("$API_BASE/repos/$o/$r/actions/artifacts?per_page=20"))) {
            is GitHubResult.Err -> res
            is GitHubResult.Ok -> runCatching {
                val artifacts = JSONObject(res.value).optJSONArray("artifacts") ?: JSONArray()
                GitHubResult.Ok(buildList {
                    for (i in 0 until artifacts.length()) {
                        val j = artifacts.getJSONObject(i)
                        add(
                            GitHubArtifactInfo(
                                id = j.optLong("id"),
                                name = j.optString("name"),
                                sizeBytes = j.optLong("size_in_bytes", 0L),
                                expired = j.optBoolean("expired", false),
                                createdAt = j.optString("created_at")
                            )
                        )
                    }
                })
            }.getOrElse { GitHubResult.Err("Failed to parse artifacts JSON.") }
        }
    }

    companion object {
        private const val API_BASE = "https://api.github.com"
        private val JSON_MEDIA_TYPE = "application/json".toMediaType()
        private val SAFE_NAME_REGEX = Regex("^[A-Za-z0-9._-]{1,100}$")

        fun defaultClient(): OkHttpClient = OkHttpClient.Builder()
            .connectTimeout(15, TimeUnit.SECONDS)
            .readTimeout(30, TimeUnit.SECONDS)
            .writeTimeout(20, TimeUnit.SECONDS)
            .build()

        fun sanitizeOwnerRepo(owner: String, repo: String): Pair<String, String>? {
            val o = owner.trim()
            val r = repo.trim().removeSuffix(".git")
            return if (SAFE_NAME_REGEX.matches(o) && SAFE_NAME_REGEX.matches(r)) o to r else null
        }

        fun isProtectedMainBranch(branch: String): Boolean {
            val norm = branch.trim().lowercase()
            return norm == "main" || norm == "master"
        }

        fun classifyStatus(code: Int): String = when (code) {
            401 -> "GitHub auth failed (HTTP 401). Save a valid fine-grained PAT in Developer Mode."
            403 -> "GitHub forbidden / rate-limited (HTTP 403). Check PAT scopes or retry later."
            404 -> "Repository, branch, or file not found (HTTP 404)."
            409 -> "Conflict (HTTP 409): file was modified remotely. Pull latest before committing."
            422 -> "Validation failed (HTTP 422). Verify branch/PR parameters."
            else -> "GitHub API error (HTTP $code)."
        }
    }
}
