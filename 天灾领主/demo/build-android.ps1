param(
    [string] $Sdk = "$env:LOCALAPPDATA\Android\Sdk",
    [string] $PlatformJar = "$Sdk\platforms\android-35\android.jar"
)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$src = Join-Path $PSScriptRoot "android"
$out = Join-Path $root ".work\apk"
$bt = Join-Path $Sdk "build-tools\35.0.0"
$java = Join-Path $env:JAVA_HOME 'bin'
if (!(Test-Path -LiteralPath $PlatformJar)) { $PlatformJar = Join-Path $root '.work\android-35\android.jar' }
if (!(Test-Path -LiteralPath $PlatformJar)) { throw 'Supply Android 35 android.jar using -PlatformJar.' }
function Invoke-AndroidTool([string]$command, [string[]]$values) {
    & $command @values
    if ($LASTEXITCODE -ne 0) {throw "$command returned $LASTEXITCODE"}
}
Invoke-AndroidTool "node.exe" @("$PSScriptRoot\make.cjs")
foreach ($folder in @('classes','dex','assets','res\drawable-nodpi')) {
    New-Item -ItemType Directory -Path "$out\$folder" -Force | Out-Null
}
Copy-Item -LiteralPath "$src\icon.png" -Destination "$out\res\drawable-nodpi\icon.png"
Copy-Item -LiteralPath "$root\天灾领主-3D试玩.html" -Destination "$out\assets\index.html"
Copy-Item -LiteralPath "$src\AndroidManifest.xml" -Destination "$out\AndroidManifest.xml"
Copy-Item -LiteralPath $PlatformJar -Destination "$out\android.jar"
Push-Location $out
try {
Invoke-AndroidTool "$bt\aapt2.exe" @('compile','--dir','res','-o','res.zip')
Invoke-AndroidTool "$bt\aapt2.exe" @('link','-I','android.jar','--manifest','AndroidManifest.xml','-A','assets','-o','raw.apk','res.zip')
Invoke-AndroidTool "$java\javac.exe" @('-encoding','UTF-8','--release','8','-classpath',$PlatformJar,'-d',"$out\classes","$src\MainActivity.java")
$classes = @(Get-ChildItem "$out\classes" -File -Filter '*.class' -Recurse | Select-Object -ExpandProperty FullName)
Invoke-AndroidTool "$java\java.exe" (@('-cp',"$bt\lib\d8.jar",'com.android.tools.r8.D8','--min-api','26','--lib',$PlatformJar,'--output',"$out\dex") + $classes)
Push-Location "$out\dex"
try { Invoke-AndroidTool "$bt\aapt.exe" @('add','..\raw.apk','classes.dex') } finally {Pop-Location}
Invoke-AndroidTool "$bt\zipalign.exe" @('-f','4','raw.apk','aligned.apk')
$store = "$out\demo-debug.jks"
if (!(Test-Path -LiteralPath $store)) {
    Invoke-AndroidTool "$java\keytool.exe" @('-genkeypair','-keystore',$store,'-storetype','JKS','-storepass','android','-keypass','android','-alias','androiddebugkey','-keyalg','RSA','-keysize','2048','-validity','10000','-dname','CN=Android Debug,O=Android,C=US')
}
Invoke-AndroidTool "$java\java.exe" @('-jar',"$bt\lib\apksigner.jar",'sign','--ks',$store,'--ks-key-alias','androiddebugkey','--ks-pass','pass:android','--key-pass','pass:android','--v4-signing-enabled','false','--out',"$out\demo.apk","$out\aligned.apk")
Invoke-AndroidTool "$java\java.exe" @('-jar',"$bt\lib\apksigner.jar",'verify','--verbose',"$out\demo.apk")
Invoke-AndroidTool "$bt\zipalign.exe" @('-c','4','demo.apk')
} finally { Pop-Location }
Copy-Item -LiteralPath "$out\demo.apk" -Destination "$root\天灾领主-安卓版.apk"
Write-Host "APK ready"

