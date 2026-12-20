# Add project specific ProGuard rules here.
# You can control the set of applied configuration files using the
# proguardFiles setting in build.gradle.
#
# For more details, see
#   http://developer.android.com/guide/developing/tools/proguard.html

# Capacitor JavaScript interface — required for native↔web communication
# when minifyEnabled is true (release builds).
-keep class com.getcapacitor.** { *; }
-keep interface com.getcapacitor.** { *; }

# Capacitor plugins registered in capacitor.plugins.json (loaded via reflection)
-keep class com.capacitorjs.plugins.localnotifications.LocalNotificationsPlugin { *; }
-keep class com.capacitorjs.plugins.splashscreen.SplashScreenPlugin { *; }

# Keep the app entry point referenced in AndroidManifest.xml
-keep class com.kuraani.app.MainActivity { *; }

# Preserve JavaScript interface for WebView communication
-keepclassmembers class * extends com.getcapacitor.BridgeActivity {
    public *;
}

# Hide original source file names in stack traces
-renamesourcefileattribute SourceFile
