; Registers the virtual camera driver (softcam) so apps like Discord can see it.
; The installer already runs as administrator, which registering needs.
!include x64.nsh

!macro customInstall
  ; 64-bit apps (Discord, Chrome, OBS)
  ${If} ${FileExists} "$INSTDIR\resources\softcam\x64\softcam.dll"
    ${DisableX64FSRedirection}
    ExecWait '"$SYSDIR\regsvr32.exe" /s "$INSTDIR\resources\softcam\x64\softcam.dll"'
    ${EnableX64FSRedirection}
  ${EndIf}
  ; 32-bit apps
  ${If} ${FileExists} "$INSTDIR\resources\softcam\Win32\softcam.dll"
    ExecWait '"$SYSDIR\regsvr32.exe" /s "$INSTDIR\resources\softcam\Win32\softcam.dll"'
  ${EndIf}
!macroend

!macro customUnInit
  ; Remove the virtual camera again before the files are deleted
  ${If} ${FileExists} "$INSTDIR\resources\softcam\x64\softcam.dll"
    ${DisableX64FSRedirection}
    ExecWait '"$SYSDIR\regsvr32.exe" /u /s "$INSTDIR\resources\softcam\x64\softcam.dll"'
    ${EnableX64FSRedirection}
  ${EndIf}
  ${If} ${FileExists} "$INSTDIR\resources\softcam\Win32\softcam.dll"
    ExecWait '"$SYSDIR\regsvr32.exe" /u /s "$INSTDIR\resources\softcam\Win32\softcam.dll"'
  ${EndIf}
!macroend
