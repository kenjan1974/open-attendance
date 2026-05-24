import org.gradle.api.GradleException
import java.util.Properties

plugins {
    id("com.android.application")
    id("kotlin-android")
    // The Flutter Gradle Plugin must be applied after the Android and Kotlin Gradle plugins.
    id("dev.flutter.flutter-gradle-plugin")
    id("com.google.gms.google-services")
}

val keystorePropertiesFile = rootProject.file("key.properties")
val keystoreProperties = Properties().apply {
    keystorePropertiesFile.inputStream().use { input ->
        load(input)
    }
}

fun requireKeystoreProperty(name: String): String {
    val value = keystoreProperties.getProperty(name)?.trim()
    if (value.isNullOrEmpty()) {
        throw GradleException("Missing '$name' in android/key.properties")
    }
    return value
}

val releaseStoreFilePath = requireKeystoreProperty("storeFile")
val releaseStorePassword = requireKeystoreProperty("storePassword")
val releaseKeyAlias = requireKeystoreProperty("keyAlias")
val releaseKeyPassword = requireKeystoreProperty("keyPassword")

android {
    namespace = "com.sandyarchfirm.attendance_app"
    compileSdk = 36
    ndkVersion = flutter.ndkVersion

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
        isCoreLibraryDesugaringEnabled = true
    }

    kotlinOptions {
        jvmTarget = JavaVersion.VERSION_17.toString()
    }

    defaultConfig {
        // TODO: Specify your own unique Application ID (https://developer.android.com/studio/build/application-id.html).
        applicationId = "com.sandyarchfirm.attendance_app"
        // You can update the following values to match your application needs.
        // For more information, see: https://flutter.dev/to/review-gradle-config.
        minSdk = flutter.minSdkVersion  // LINE SDK 要求 >= 23；GPS/Wi-Fi 需 >= 21
        targetSdk = 36
        versionCode = flutter.versionCode
        versionName = flutter.versionName
        // LINE SDK Channel ID（執行期由 --dart-define 覆蓋）
        manifestPlaceholders["line_channel_id"] = "2009275631"
    }

    signingConfigs {
        create("release") {
            storeFile = file(releaseStoreFilePath)
            storePassword = releaseStorePassword
            keyAlias = releaseKeyAlias
            keyPassword = releaseKeyPassword
        }
    }

    buildTypes {
        release {
            signingConfig = signingConfigs.getByName("release")
        }
    }
}

flutter {
    source = "../.."
}

dependencies {
    implementation("androidx.core:core:1.17.0")
    coreLibraryDesugaring("com.android.tools:desugar_jdk_libs:2.1.4")
}
