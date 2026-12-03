@echo off
chcp 65001 > nul
echo data 폴더의 문제 CSV를 홈페이지에 반영해요...
echo.
python "%~dp0tools\csv_to_js.py"
echo.
pause
