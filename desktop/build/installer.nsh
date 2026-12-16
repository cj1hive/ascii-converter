; Adds the "ASCII Camera" device to Windows by registering the virtual camera driver.
; The installer already runs as administrator, which registering needs.
!include x64.nsh

; Registers the 64-bit driver and tells the person if Windows refuses
!macro registerVirtualCamera64 dll
  ExecWait '"$SYSDIR\regsvr32.exe" /s "${dll}"' $0
  ${If} $0 != 0
    MessageBox MB_OK|MB_ICONEXCLAMATION "The ASCII Camera device could not be added to Windows (error $0).$\r$\n$\r$\nThe app still works, but apps like Discord will not list ASCII Camera. Run the installer again and accept the administrator prompt." /SD IDOK
  ${EndIf}
!macroend

!macro customInstall
  ; 64-bit apps (Discord, Chrome, OBS)
  ${If} ${FileExists} "$INSTDIR\resources\softcam\x64\softcam.dll"
    ${DisableX64FSRedirection}
    !insertmacro registerVirtualCamera64 "$INSTDIR\resources\softcam\x64\softcam.dll"
    ${EnableX64FSRedirection}
  ${EndIf}
  ; 32-bit apps
  ${If} ${FileExists} "$INSTDIR\resources\softcam\Win32\softcam.dll"
    ExecWait '"$SYSDIR\regsvr32.exe" /s "$INSTDIR\resources\softcam\Win32\softcam.dll"'
  ${EndIf}
!macroend

!macro customUnInit
  ; Remove the device from Windows again before the files are deleted
  ${If} ${FileExists} "$INSTDIR\resources\softcam\x64\softcam.dll"
    ${DisableX64FSRedirection}
    ExecWait '"$SYSDIR\regsvr32.exe" /u /s "$INSTDIR\resources\softcam\x64\softcam.dll"'
    ${EnableX64FSRedirection}
  ${EndIf}
  ${If} ${FileExists} "$INSTDIR\resources\softcam\Win32\softcam.dll"
    ExecWait '"$SYSDIR\regsvr32.exe" /u /s "$INSTDIR\resources\softcam\Win32\softcam.dll"'
  ${EndIf}
!macroend
