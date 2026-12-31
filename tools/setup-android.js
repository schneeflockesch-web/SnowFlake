// Переносит иконки, заставку и настройки в сгенерированный Capacitor проект android/.
const fs=require('fs'),path=require('path');
const root=path.join(__dirname,'..'),res=path.join(root,'android/app/src/main/res'),src=path.join(root,'android-res');
if(!fs.existsSync(res)){console.error('Сначала выполните: npx cap add android');process.exit(1);}
if(!fs.existsSync(src))require('./make-icons.js');
const {png,image}=require('./make-icons.js');
for(const dir of fs.readdirSync(src)){
  const from=path.join(src,dir);if(!fs.statSync(from).isDirectory())continue;
  fs.mkdirSync(path.join(res,dir),{recursive:true});
  for(const f of fs.readdirSync(from))fs.copyFileSync(path.join(from,f),path.join(res,dir,f));
}
/* заставки Capacitor заменяются своими того же размера */
for(const dir of fs.readdirSync(res)){
  const file=path.join(res,dir,'splash.png');if(!fs.existsSync(file))continue;
  const h=fs.readFileSync(file),w=h.readUInt32BE(16),hh=h.readUInt32BE(20);
  png(file,w,hh,image(w,hh,{bg:true,flake:.22,title:true}));
}
/* фон системной заставки Android 12+ */
const styles=path.join(res,'values/styles.xml');let s=fs.readFileSync(styles,'utf8');
if(!s.includes('windowSplashScreenBackground'))s=s.replace(/(<style name="AppTheme\.NoActionBarLaunch"[^>]*>)/,'$1\n        <item name="windowSplashScreenBackground">#122b45</item>');
fs.writeFileSync(styles,s);
/* номер версии и подпись release из android/keystore.properties */
const gradle=path.join(root,'android/app/build.gradle');let g=fs.readFileSync(gradle,'utf8');
g=g.replace(/versionCode [^\n]+/,'versionCode((System.getenv("GITHUB_RUN_NUMBER") ?: "1") as int)').replace(/versionName "[^"]*"/,'versionName "7.0"');
if(!g.includes('keystore.properties'))g+=`
def ksFile = rootProject.file("keystore.properties")
if (ksFile.exists()) {
    def ks = new Properties()
    ksFile.withInputStream { ks.load(it) }
    android {
        signingConfigs {
            release {
                storeFile rootProject.file(ks["storeFile"])
                storePassword ks["storePassword"]
                keyAlias ks["keyAlias"]
                keyPassword ks["keyPassword"]
            }
        }
        buildTypes { release { signingConfig signingConfigs.release } }
    }
}
`;
fs.writeFileSync(gradle,g);
/* постоянный ключ подписи из кэша CI, чтобы новая сборка ставилась поверх старой */
require('fs').appendFileSync('android/app/build.gradle',`
if (System.getenv("SNOWWAR_DEBUG_KEY")) {
  android.signingConfigs.debug.storeFile = file(System.getenv("SNOWWAR_DEBUG_KEY"))
  android.signingConfigs.debug.storePassword = "android"
  android.signingConfigs.debug.keyAlias = "androiddebugkey"
  android.signingConfigs.debug.keyPassword = "android"
}
`);
console.log('Android-проект настроен');
