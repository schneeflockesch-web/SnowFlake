// Окно Windows-версии: тот же однофайловый билд, что и в браузере
const {app,BrowserWindow,Menu}=require('electron'),path=require('path');
if(!app.requestSingleInstanceLock())app.quit();
else app.whenReady().then(()=>{
  Menu.setApplicationMenu(null);
  const win=new BrowserWindow({width:1366,height:820,minWidth:900,minHeight:600,show:false,backgroundColor:'#0a1420',
    title:'SnowWar',icon:path.join(__dirname,'build/icon.png'),webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,spellcheck:false}});
  win.once('ready-to-show',()=>{win.maximize();win.show();});
  win.webContents.setWindowOpenHandler(()=>({action:'deny'}));
  win.webContents.on('will-navigate',(e,url)=>{if(url!==win.webContents.getURL())e.preventDefault();});
  win.webContents.on('before-input-event',(e,k)=>{if(k.type==='keyDown'&&k.key==='F11'){win.setFullScreen(!win.isFullScreen());e.preventDefault();}});
  app.on('second-instance',()=>{if(win.isMinimized())win.restore();win.focus();});
  win.loadFile(path.join(__dirname,'game.html'));
});
app.on('window-all-closed',()=>app.quit());
