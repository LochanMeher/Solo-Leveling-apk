@echo off
echo === SOLO LEVELING Android APK Builder (Windows) ===
call npm install
call npm install @capacitor/core @capacitor/cli @capacitor/android
call npm run build

if not exist android (
  call npx cap add android
)
call npx cap sync android

echo Copying SOLO LEVELING app icons and splash screen...
set RES=android\app\src\main\res
if exist %RES%\drawable\ic_launcher_background.xml del /F /Q %RES%\drawable\ic_launcher_background.xml
if exist %RES%\drawable-v24\ic_launcher_foreground.xml del /F /Q %RES%\drawable-v24\ic_launcher_foreground.xml

for %%D in (mipmap-mdpi mipmap-hdpi mipmap-xhdpi mipmap-xxhdpi mipmap-xxxhdpi) do (
  mkdir %RES%\%%D 2>nul
  copy /Y android-assets\%%D\ic_launcher.png %RES%\%%D\ic_launcher.png >nul
  copy /Y android-assets\%%D\ic_launcher_round.png %RES%\%%D\ic_launcher_round.png >nul
  copy /Y android-assets\%%D\ic_launcher_foreground.png %RES%\%%D\ic_launcher_foreground.png >nul
)

mkdir %RES%\mipmap-anydpi-v26 2>nul
(
echo ^<?xml version="1.0" encoding="utf-8"?^>
echo ^<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android"^>
echo     ^<background android:drawable="@color/ic_launcher_background"/^>
echo     ^<foreground android:drawable="@mipmap/ic_launcher_foreground"/^>
echo ^</adaptive-icon^>
) > %RES%\mipmap-anydpi-v26\ic_launcher.xml
copy /Y %RES%\mipmap-anydpi-v26\ic_launcher.xml %RES%\mipmap-anydpi-v26\ic_launcher_round.xml >nul

mkdir %RES%\values 2>nul
(
echo ^<?xml version="1.0" encoding="utf-8"?^>
echo ^<resources^>
echo     ^<color name="ic_launcher_background"^>#050811^</color^>
echo ^</resources^>
) > %RES%\values\ic_launcher_background.xml

for /R %RES% %%F in (splash.png) do (
  echo %%F | findstr /I "land" >nul && (
    copy /Y android-assets\splash-land.png "%%F" >nul
  ) || (
    echo %%F | findstr /I "port" >nul && (
      copy /Y android-assets\splash-port.png "%%F" >nul
    ) || (
      copy /Y android-assets\splash-square.png "%%F" >nul
    )
  )
)
mkdir %RES%\drawable 2>nul
copy /Y android-assets\splash-port.png %RES%\drawable\splash.png >nul

echo Building APK with Gradle...
cd android
call gradlew.bat assembleDebug
echo.
echo DONE! Your shareable APK is ready at:
echo android\app\build\outputs\apk\debug\app-debug.apk
pause
