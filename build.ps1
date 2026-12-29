$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
$bt=Join-Path $env:ANDROID_HOME 'build-tools\36.0.0'
$android=Join-Path $env:ANDROID_HOME 'platforms\android-36\android.jar'
$jdk=Join-Path $env:JAVA_HOME 'bin'
$env:Path="$jdk;$env:Path"
function Invoke-Checked([string]$exe,[string[]]$argsList) {
    & $exe @argsList
    if($LASTEXITCODE -ne 0){throw "$exe failed ($LASTEXITCODE)"}
}
Invoke-Checked node @('build.mjs')
$dest=Join-Path (Resolve-Path build).Path ('tmp-'+[guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path "$dest\classes","$dest\dex" | Out-Null
Invoke-Checked "$bt\aapt2.exe" @('compile','--dir','android\res','-o',"$dest\resources.zip")
Invoke-Checked "$bt\aapt2.exe" @('link','-I',$android,'-A','build\assets','--manifest','android\AndroidManifest.xml','-o',"$dest\base.apk","$dest\resources.zip")
$files=@(Get-ChildItem android -Filter *.java | ForEach-Object FullName)
Invoke-Checked "$jdk\javac.exe" (@('-encoding','UTF-8','-source','8','-target','8','-bootclasspath',"$bt\core-lambda-stubs.jar;$android",'-d',"$dest\classes")+$files)
Invoke-Checked "$jdk\jar.exe" @('cf',"$dest\classes.jar",'-C',"$dest\classes",'.')
Invoke-Checked "$jdk\java.exe" @('-cp',"$bt\lib\d8.jar",'com.android.tools.r8.D8','--min-api','28','--lib',$android,'--output',"$dest\dex","$dest\classes.jar")
Invoke-Checked "$jdk\jar.exe" @('uf',"$dest\base.apk",'-C',"$dest\dex",'classes.dex')
Invoke-Checked "$bt\zipalign.exe" @('-f','4',"$dest\base.apk","$dest\aligned.apk")
if(!$env:PORTION_KEYS){throw 'Set PORTION_KEYS to a private folder outside the repository.'}
$keys=$env:PORTION_KEYS
New-Item -ItemType Directory -Force $keys | Out-Null
if(!(Test-Path "$keys\portion.p12")){
    if(Test-Path "$keys\store.pass"){throw 'Recover original signing key first'}
    $secret=New-Object byte[] 32
    [System.Security.Cryptography.RandomNumberGenerator]::Fill($secret)
    [Convert]::ToBase64String($secret) | Set-Content -Encoding ascii "$keys\store.pass"
    Invoke-Checked "$jdk\keytool.exe" @('-genkeypair','-storetype','PKCS12','-keystore',"$keys\portion.p12",'-alias','portion','-dname','CN=Portion Android','-keyalg','RSA','-keysize','3072','-validity','10000','-storepass:file',"$keys\store.pass")
}
Invoke-Checked "$jdk\java.exe" @('-jar',"$bt\lib\apksigner.jar",'sign','--ks',"$keys\portion.p12",'--ks-pass',"file:$keys\store.pass",'--v4-signing-enabled','false','--out','build\Portion.apk',"$dest\aligned.apk")
Invoke-Checked "$jdk\java.exe" @('-jar',"$bt\lib\apksigner.jar",'verify','--verbose','--print-certs','build\Portion.apk')
Invoke-Checked "$bt\zipalign.exe" @('-c','4','build\Portion.apk')
Get-FileHash build\Portion.apk

