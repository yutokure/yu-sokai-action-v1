import java.io.File
import java.util.Properties
import javax.inject.Inject
import org.gradle.api.configuration.BuildFeatures

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("rust")
}

val tauriProperties = Properties().apply {
    val propFile = file("tauri.properties")
    if (propFile.exists()) {
        propFile.inputStream().use { load(it) }
    }
}

abstract class SigningBuildFeatures {
    @get:Inject
    abstract val features: BuildFeatures
}

val signingVariables = mapOf(
    "storeFile" to "YU_ANDROID_RELEASE_STORE_FILE",
    "storePassword" to "YU_ANDROID_RELEASE_STORE_PASSWORD",
    "keyAlias" to "YU_ANDROID_RELEASE_KEY_ALIAS",
    "keyPassword" to "YU_ANDROID_RELEASE_KEY_PASSWORD"
)
val signingInputs = signingVariables.mapValues { (_, name) -> providers.environmentVariable(name) }
val signingRequested = providers.environmentVariable("YU_BUILD_SHA").isPresent ||
    signingInputs.values.any { it.isPresent }

if (signingRequested && objects.newInstance(SigningBuildFeatures::class.java).features.configurationCache.active.get()) {
    throw GradleException("Disable the Gradle configuration cache before configuring Android release signing.")
}

val releaseSigning = if (signingRequested) signingInputs.mapValues { (_, input) -> input.orNull } else emptyMap()
if (signingRequested && releaseSigning.values.any { it.isNullOrBlank() }) {
    throw GradleException("Set all four YU_ANDROID_RELEASE signing environment variables.")
}

val releaseStore = releaseSigning["storeFile"]?.let(::File)?.let { file ->
    runCatching {
        val repository = rootProject.projectDir.resolve("../../..").canonicalFile.toPath()
        file.canonicalFile.takeIf { file.isAbsolute && it.isFile && !it.toPath().startsWith(repository) }
    }.getOrNull()
}
if (signingRequested && releaseStore == null) {
    throw GradleException("Android release signing requires an existing keystore at an absolute path outside the repository.")
}

android {
    compileSdk = 36
    namespace = "com.yutokure.yusokaiaction"
    defaultConfig {
        manifestPlaceholders["usesCleartextTraffic"] = "false"
        applicationId = "com.yutokure.yusokaiaction"
        minSdk = 26
        targetSdk = 36
        versionCode = tauriProperties.getProperty("tauri.android.versionCode", "1").toInt()
        versionName = tauriProperties.getProperty("tauri.android.versionName", "1.0")
    }
    if (releaseStore != null) {
        signingConfigs.create("release") {
            storeFile = releaseStore
            storePassword = releaseSigning["storePassword"]
            keyAlias = releaseSigning["keyAlias"]
            keyPassword = releaseSigning["keyPassword"]
        }
    }
    buildTypes {
        getByName("debug") {
            applicationIdSuffix = ".debug"
            manifestPlaceholders["usesCleartextTraffic"] = "true"
            isDebuggable = true
            isJniDebuggable = true
            isMinifyEnabled = false
            packaging {                jniLibs.keepDebugSymbols.add("*/arm64-v8a/*.so")
                jniLibs.keepDebugSymbols.add("*/armeabi-v7a/*.so")
                jniLibs.keepDebugSymbols.add("*/x86/*.so")
                jniLibs.keepDebugSymbols.add("*/x86_64/*.so")
            }
        }
        getByName("release") {
            if (releaseStore != null) signingConfig = signingConfigs.getByName("release")
            isMinifyEnabled = true
            proguardFiles(
                *fileTree(".") { include("**/*.pro") }
                    .plus(getDefaultProguardFile("proguard-android-optimize.txt"))
                    .toList().toTypedArray()
            )
        }
    }
    kotlinOptions {
        jvmTarget = "1.8"
    }
    buildFeatures {
        buildConfig = true
    }
}

rust {
    rootDirRel = "../../../"
}

dependencies {
    implementation("androidx.webkit:webkit:1.14.0")
    implementation("androidx.appcompat:appcompat:1.7.1")
    implementation("androidx.activity:activity-ktx:1.10.1")
    implementation("com.google.android.material:material:1.12.0")
    implementation("androidx.lifecycle:lifecycle-process:2.10.0")
    testImplementation("junit:junit:4.13.2")
    androidTestImplementation("androidx.test.ext:junit:1.1.4")
    androidTestImplementation("androidx.test.espresso:espresso-core:3.5.0")
}

apply(from = "tauri.build.gradle.kts")