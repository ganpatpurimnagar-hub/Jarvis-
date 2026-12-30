package ai.jarvis.core.device

import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.hardware.camera2.CameraAccessException
import android.hardware.camera2.CameraCharacteristics
import android.hardware.camera2.CameraManager
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.os.BatteryManager
import android.os.Build
import android.os.Environment
import android.os.StatFs
import android.provider.Settings
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

data class NativeDeviceReport(
    val batteryPercent: Int,
    val isCharging: Boolean,
    val freeStorageGb: Double,
    val totalStorageGb: Double,
    val networkStatus: String,
    val isOnline: Boolean,
    val hasFlashlight: Boolean,
    val androidVersion: String,
    val model: String
) {
    fun toDisplaySummary(): String = buildString {
        appendLine("Device: $model")
        appendLine("OS: $androidVersion")
        appendLine(
            "Battery: " + if (batteryPercent >= 0) {
                "$batteryPercent% (${if (isCharging) "Charging" else "Discharging"})"
            } else {
                "Unavailable"
            }
        )
        appendLine("Free Storage: $freeStorageGb GB / $totalStorageGb GB")
        appendLine("Network: $networkStatus")
        append("Flashlight Hardware: ${if (hasFlashlight) "Available" else "Not detected"}")
    }
}

sealed interface DeviceActionResult {
    data class Success(val message: String) : DeviceActionResult
    data class Failure(val message: String) : DeviceActionResult
}

class DeviceDiagnostics(private val context: Context) {

    companion object {
        internal fun hasValidatedInternet(
            hasInternetCapability: Boolean,
            isValidatedCapability: Boolean
        ): Boolean = hasInternetCapability && isValidatedCapability
    }


    suspend fun readReportAsync(): NativeDeviceReport = withContext(Dispatchers.IO) {
        readReport()
    }

    fun readReport(): NativeDeviceReport {
        val intent = runCatching {
            context.registerReceiver(null, IntentFilter(Intent.ACTION_BATTERY_CHANGED))
        }.getOrNull()
        val level = intent?.getIntExtra(BatteryManager.EXTRA_LEVEL, -1) ?: -1
        val scale = intent?.getIntExtra(BatteryManager.EXTRA_SCALE, 100) ?: 100
        val batteryPct = if (level >= 0 && scale > 0) (level * 100) / scale else -1
        val status = intent?.getIntExtra(BatteryManager.EXTRA_STATUS, -1) ?: -1
        val charging = status == BatteryManager.BATTERY_STATUS_CHARGING ||
            status == BatteryManager.BATTERY_STATUS_FULL

        val (freeGb, totalGb) = runCatching {
            val stat = StatFs(Environment.getDataDirectory().path)
            val free = Math.round((stat.availableBytes / (1024.0 * 1024.0 * 1024.0)) * 10.0) / 10.0
            val total = Math.round((stat.totalBytes / (1024.0 * 1024.0 * 1024.0)) * 10.0) / 10.0
            free to total
        }.getOrDefault(0.0 to 0.0)

        val (networkLabel, online) = inspectNetwork()

        return NativeDeviceReport(
            batteryPercent = batteryPct,
            isCharging = charging,
            freeStorageGb = freeGb,
            totalStorageGb = totalGb,
            networkStatus = networkLabel,
            isOnline = online,
            hasFlashlight = findFlashCameraId() != null,
            androidVersion = "Android ${Build.VERSION.RELEASE} (API ${Build.VERSION.SDK_INT})",
            model = "${Build.MANUFACTURER} ${Build.MODEL}"
        )
    }

    fun isOnline(): Boolean = inspectNetwork().second

    private fun inspectNetwork(): Pair<String, Boolean> {
        return runCatching {
            val cm = context.getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
            val activeNet = cm.activeNetwork ?: return "Offline" to false
            val caps = cm.getNetworkCapabilities(activeNet) ?: return "Offline" to false
            val hasInternet = hasValidatedInternet(
                hasInternetCapability = caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET),
                isValidatedCapability = caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED)
            )
            val label = when {
                caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) -> "Wi-Fi"
                caps.hasTransport(NetworkCapabilities.TRANSPORT_CELLULAR) -> "Mobile Data"
                caps.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET) -> "Ethernet"
                caps.hasTransport(NetworkCapabilities.TRANSPORT_VPN) -> "VPN"
                else -> "Connected"
            }
            (if (hasInternet) label else "$label (No internet)") to hasInternet
        }.getOrDefault("Unavailable" to false)
    }

    private fun findFlashCameraId(): String? {
        return runCatching {
            val cam = context.getSystemService(Context.CAMERA_SERVICE) as CameraManager
            cam.cameraIdList.firstOrNull { id ->
                val chars = cam.getCameraCharacteristics(id)
                val hasFlash = chars.get(CameraCharacteristics.FLASH_INFO_AVAILABLE) == true
                val facing = chars.get(CameraCharacteristics.LENS_FACING)
                hasFlash && facing == CameraCharacteristics.LENS_FACING_BACK
            } ?: cam.cameraIdList.firstOrNull { id ->
                cam.getCameraCharacteristics(id).get(CameraCharacteristics.FLASH_INFO_AVAILABLE) == true
            }
        }.getOrNull()
    }

    fun toggleTorch(enable: Boolean): DeviceActionResult {
        val flashId = findFlashCameraId()
            ?: return DeviceActionResult.Failure("Is device par flashlight hardware detect nahi hua.")
        return try {
            val cam = context.getSystemService(Context.CAMERA_SERVICE) as CameraManager
            cam.setTorchMode(flashId, enable)
            DeviceActionResult.Success(if (enable) "Flashlight ON ho gayi." else "Flashlight OFF ho gayi.")
        } catch (e: CameraAccessException) {
            DeviceActionResult.Failure("Flashlight abhi busy hai ya camera access blocked hai (${e.reason}).")
        } catch (e: SecurityException) {
            DeviceActionResult.Failure("Flashlight ke liye camera permission allow karein.")
        } catch (e: Exception) {
            DeviceActionResult.Failure("Flashlight control failed: ${e.message ?: "unknown error"}")
        }
    }

    fun openWifiSettings(): DeviceActionResult {
        val action = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            Settings.Panel.ACTION_WIFI
        } else {
            Settings.ACTION_WIFI_SETTINGS
        }
        return launchSettingsIntent(action, Settings.ACTION_WIFI_SETTINGS, "Wi-Fi settings")
    }

    fun openBluetoothSettings(): DeviceActionResult =
        launchSettingsIntent(Settings.ACTION_BLUETOOTH_SETTINGS, Settings.ACTION_SETTINGS, "Bluetooth settings")

    private fun launchSettingsIntent(primary: String, fallback: String, label: String): DeviceActionResult {
        return try {
            context.startActivity(Intent(primary).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            DeviceActionResult.Success("Opened $label.")
        } catch (_: ActivityNotFoundException) {
            runCatching {
                context.startActivity(Intent(fallback).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                DeviceActionResult.Success("Opened fallback settings screen.")
            }.getOrElse {
                DeviceActionResult.Failure("Could not open $label on this device.")
            }
        }
    }
}
