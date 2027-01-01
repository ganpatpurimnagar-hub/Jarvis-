export type ProjectStack =
  | 'android-compose'
  | 'react-vite'
  | 'nextjs'
  | 'vanilla-web'
  | 'node-api'
  | 'react-pwa'
  | 'godot';

export interface ScaffoldFile {
  path: string;
  content: string;
}

export interface ProjectScaffoldInput {
  name: string;
  description: string;
  stack: ProjectStack;
}

const SAFE_NAME = /^[A-Za-z0-9][A-Za-z0-9 ._-]{0,79}$/;
const MAX_DESCRIPTION_CHARS = 1000;

function packageName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60) || 'jarvis-project';
}

function withoutCodeQuotes(value: string): string {
  return value
    .replaceAll('\\', '')
    .replaceAll('"', '')
    .replaceAll("'", '')
    .replaceAll('$', '')
    .replace(/\s+/g, ' ')
    .trim();
}

function kotlinPackage(name: string): string {
  const identifier = name.toLowerCase().replace(/[^a-z0-9]+/g, '');
  return `ai.jarvis.${identifier || 'project'}`;
}

function androidScaffold(name: string, description: string): ScaffoldFile[] {
  const appPackage = kotlinPackage(name);
  return [
    {
      path: 'settings.gradle.kts',
      content: `pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}

dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}

rootProject.name = "${name}"
include(":app")
`,
    },
    {
      path: 'build.gradle.kts',
      content: `plugins {
    id("com.android.application") version "8.7.3" apply false
    id("org.jetbrains.kotlin.android") version "2.0.21" apply false
    id("org.jetbrains.kotlin.plugin.compose") version "2.0.21" apply false
}
`,
    },
    {
      path: 'gradle.properties',
      content: `org.gradle.jvmargs=-Xmx2g -Dfile.encoding=UTF-8
android.useAndroidX=true
kotlin.code.style=official
`,
    },
    {
      path: 'app/build.gradle.kts',
      content: `plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
}

android {
    namespace = "${appPackage}"
    compileSdk = 35

    defaultConfig {
        applicationId = "${appPackage}"
        minSdk = 26
        targetSdk = 35
        versionCode = 1
        versionName = "1.0"
    }

    buildFeatures { compose = true }
}

dependencies {
    implementation(platform("androidx.compose:compose-bom:2024.12.01"))
    implementation("androidx.activity:activity-compose:1.9.3")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.ui:ui-tooling-preview")
    debugImplementation("androidx.compose.ui:ui-tooling")
}
`,
    },
    {
      path: 'app/src/main/AndroidManifest.xml',
      content: `<manifest xmlns:android="http://schemas.android.com/apk/res/android">
    <application
        android:allowBackup="false"
        android:label="${name.replace(/[&<>"']/g, '')}"
        android:supportsRtl="true"
        android:theme="@android:style/Theme.Material.Light.NoActionBar">
        <activity
            android:name=".MainActivity"
            android:exported="true">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>
    </application>
</manifest>
`,
    },
    {
      path: `app/src/main/java/${appPackage.replace(/\./g, '/')}/MainActivity.kt`,
      content: `package ${appPackage}

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            MaterialTheme {
                Surface(modifier = Modifier.fillMaxSize()) {
                    Column(
                        modifier = Modifier.fillMaxSize(),
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.Center
                    ) {
                        Text("${name}")
                        Text("${withoutCodeQuotes(description).slice(0, 180)}")
                    }
                }
            }
        }
    }
}
`,
    },
  ];
}

function reactScaffold(name: string, description: string): ScaffoldFile[] {
  return [
    {
      path: 'package.json',
      content: `${JSON.stringify({
  name: packageName(name),
  private: true,
  version: '0.1.0',
  type: 'module',
  description: '${withoutCodeQuotes(description).slice(0, 180)}',
  scripts: { dev: 'vite', build: 'vite build', preview: 'vite preview' },
  dependencies: { '@vitejs/plugin-react': '^4.3.4', vite: '^6.0.7', react: '^18.3.1', 'react-dom': '^18.3.1' },
  devDependencies: {},
}, null, 2)}
`,
    },
    {
      path: 'index.html',
      content: `<!doctype html>
<html lang="en">
  <head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" /><title>${name.replace(/[&<>"']/g, '')}</title></head>
  <body><div id="root"></div><script type="module" src="/src/main.jsx"></script></body>
</html>
`,
    },
    {
      path: 'vite.config.js',
      content: `import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({ plugins: [react()] });
`,
    },
    {
      path: 'src/main.jsx',
      content: `import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './style.css';

createRoot(document.getElementById('root')).render(<React.StrictMode><App /></React.StrictMode>);
`,
    },
    {
      path: 'src/App.jsx',
      content: `export default function App() {
  return <main><p className="eyebrow">JARVIS project starter</p><h1>${name.replace(/[&<>"']/g, '')}</h1><p>${description.replace(/[&<>"']/g, '').slice(0, 300)}</p></main>;
}
`,
    },
    {
      path: 'src/style.css',
      content: `:root { font-family: system-ui, sans-serif; color: #172033; background: #f5f7fb; }
body { margin: 0; min-height: 100vh; display: grid; place-items: center; }
main { max-width: 46rem; padding: 3rem; }
h1 { font-size: clamp(2.5rem, 8vw, 4rem); margin: .25rem 0 1rem; }
.eyebrow { color: #3759c7; font-weight: 700; text-transform: uppercase; letter-spacing: .12em; }
`,
    },
  ];
}

function nextScaffold(name: string, description: string): ScaffoldFile[] {
  return [
    {
      path: 'package.json',
      content: `${JSON.stringify({
  name: packageName(name),
  version: '0.1.0',
  private: true,
  description: '${withoutCodeQuotes(description).slice(0, 180)}',
  scripts: { dev: 'next dev', build: 'next build', start: 'next start', lint: 'next lint' },
  dependencies: { next: '^14.2.21', react: '^18.3.1', 'react-dom': '^18.3.1' },
}, null, 2)}
`,
    },
    {
      path: 'app/layout.jsx',
      content: `export const metadata = { title: '${name}', description: '${withoutCodeQuotes(description).slice(0, 180)}' };

export default function RootLayout({ children }) {
  return <html lang="en"><body>{children}</body></html>;
}
`,
    },
    {
      path: 'app/page.jsx',
      content: `export default function Home() {
  return <main><h1>${name.replace(/[&<>"']/g, '')}</h1><p>${description.replace(/[&<>"']/g, '').slice(0, 300)}</p></main>;
}
`,
    },
  ];
}

function vanillaScaffold(name: string, description: string): ScaffoldFile[] {
  return [
    {
      path: 'index.html',
      content: `<!doctype html>
<html lang="en">
  <head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" /><title>${name.replace(/[&<>"']/g, '')}</title><link rel="stylesheet" href="src/style.css" /></head>
  <body><main><p class="eyebrow">JARVIS project starter</p><h1>${name.replace(/[&<>"']/g, '')}</h1><p>${description.replace(/[&<>"']/g, '').slice(0, 300)}</p><button id="action">Get started</button><p id="status" aria-live="polite"></p></main><script type="module" src="src/main.js"></script></body>
</html>
`,
    },
    {
      path: 'src/main.js',
      content: `document.querySelector('#action').addEventListener('click', () => {
  document.querySelector('#status').textContent = 'Your project is ready for development.';
});
`,
    },
    {
      path: 'src/style.css',
      content: `:root { font-family: system-ui, sans-serif; color: #172033; background: #f5f7fb; }
body { margin: 0; min-height: 100vh; display: grid; place-items: center; }
main { max-width: 46rem; padding: 3rem; }
h1 { font-size: clamp(2.5rem, 8vw, 4rem); margin: .25rem 0 1rem; }
button { border: 0; border-radius: .5rem; padding: .8rem 1rem; color: white; background: #3759c7; cursor: pointer; }
.eyebrow { color: #3759c7; font-weight: 700; text-transform: uppercase; letter-spacing: .12em; }
`,
    },
  ];
}

function backendScaffold(name: string, description: string): ScaffoldFile[] {
  return [
    {
      path: 'package.json',
      content: `${JSON.stringify({
  name: packageName(name),
  private: true,
  version: '0.1.0',
  type: 'module',
  description: '${withoutCodeQuotes(description).slice(0, 180)}',
  scripts: { start: 'node src/server.js', test: 'node --test' },
  dependencies: { express: '^4.21.2' },
}, null, 2)}
`,
    },
    {
      path: 'src/app.js',
      content: `import express from 'express';

const app = express();
app.disable('x-powered-by');
app.get('/health', (_request, response) => response.json({ ok: true, service: '${packageName(name)}' }));
export default app;
`,
    },
    {
      path: 'src/server.js',
      content: `import app from './app.js';

const port = Number(process.env.PORT || 3000);
app.listen(port, () => console.log(\`API listening on port \${port}\`));
`,
    },
    {
      path: 'test/health.test.js',
      content: `import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { test } from 'node:test';
import app from '../src/app.js';

test('GET /health responds with service health', async () => {
  const server = createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Test server did not start');
  try {
    const response = await fetch(\`http://127.0.0.1:\${address.port}/health\`);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { ok: true, service: '${packageName(name)}' });
  } finally {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
});
`,
    },
    { path: '.env.example', content: 'PORT=3000\n' },
  ];
}

function pwaScaffold(name: string, description: string): ScaffoldFile[] {
  const files = reactScaffold(name, description);
  files.push(
    {
      path: 'public/manifest.webmanifest',
      content: `${JSON.stringify({
  name,
  short_name: name.slice(0, 20),
  start_url: '/',
  display: 'standalone',
  background_color: '#f5f7fb',
  theme_color: '#3759c7',
  icons: [],
}, null, 2)}
`,
    },
    {
      path: 'public/sw.js',
      content: `const CACHE_NAME = 'app-shell-v1';
self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(['/'])));
});
self.addEventListener('fetch', (event) => {
  if (event.request.method === 'GET') {
    event.respondWith(caches.match(event.request).then((cached) => cached || fetch(event.request)));
  }
});
`,
    }
  );
  files.find((file) => file.path === 'index.html')!.content = files
    .find((file) => file.path === 'index.html')!.content
    .replace('<title>', '<link rel="manifest" href="/manifest.webmanifest" /><title>');
  files.find((file) => file.path === 'src/main.jsx')!.content +=
    `\nif ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js'));\n`;
  return files;
}

function godotScaffold(name: string, description: string): ScaffoldFile[] {
  return [
    {
      path: 'project.godot',
      content: `; Engine configuration file.
config_version=5

[application]
config/name="${name}"
config/description="${withoutCodeQuotes(description).slice(0, 180)}"
run/main_scene="res://scenes/main.tscn"

[rendering]
renderer/rendering_method="gl_compatibility"
`,
    },
    {
      path: 'scenes/main.tscn',
      content: `[gd_scene load_steps=2 format=3]

[ext_resource type="Script" path="res://scripts/main.gd" id="1"]

[node name="Main" type="Node2D"]
script = ExtResource("1")
`,
    },
    {
      path: 'scripts/main.gd',
      content: `extends Node2D

func _ready() -> void:
    print("${name} is ready")
`,
    },
  ];
}

export function generateProjectScaffold(input: ProjectScaffoldInput): ScaffoldFile[] {
  if (!SAFE_NAME.test(input.name.trim())) {
    throw new Error('Project name must be 1–80 letters, numbers, spaces, dots, underscores, or hyphens.');
  }
  if (typeof input.description !== 'string' || input.description.trim().length > MAX_DESCRIPTION_CHARS) {
    throw new Error('Project description must be no more than 1,000 characters.');
  }
  const name = input.name.trim();
  const description = input.description.trim() || `Starter project for ${name}.`;
  let files: ScaffoldFile[];
  switch (input.stack) {
    case 'android-compose':
      files = androidScaffold(name, description);
      break;
    case 'react-vite':
      files = reactScaffold(name, description);
      break;
    case 'nextjs':
      files = nextScaffold(name, description);
      break;
    case 'vanilla-web':
      files = vanillaScaffold(name, description);
      break;
    case 'node-api':
      files = backendScaffold(name, description);
      break;
    case 'react-pwa':
      files = pwaScaffold(name, description);
      break;
    case 'godot':
      files = godotScaffold(name, description);
      break;
    default:
      throw new Error('Choose a supported technology stack.');
  }
  if (files.length > 12 || files.some((file) => Buffer.byteLength(file.content, 'utf8') > 100_000)) {
    throw new Error('Generated scaffold exceeds the supported file limits.');
  }
  return files;
}
