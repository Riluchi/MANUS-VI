@echo off
setlocal
rem Use a full executable path. Never search the extracted folder for Python.
if exist "%SystemRoot%\pyw.exe" (
    start "" "%SystemRoot%\pyw.exe" -3 -I -S -B "%~dp0Studio.pyw" --studio
    exit /b
)
for %%P in (pyw.exe) do if not "%%~$PATH:P"=="" (
    start "" "%%~$PATH:P" -3 -I -S -B "%~dp0Studio.pyw" --studio
    exit /b
)
for %%P in (pythonw.exe) do if not "%%~$PATH:P"=="" (
    start "" "%%~$PATH:P" -I -S -B "%~dp0Studio.pyw" --studio
    exit /b
)
echo Python 3 with Tcl/Tk is required. Install it and run OpenStudio.cmd again.
pause
exit /b 1
