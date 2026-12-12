' 静默启动汉化（无黑色控制台窗口）；以等待方式保持 Node 常驻守护
Set fso = CreateObject("Scripting.FileSystemObject")
Set sh = CreateObject("WScript.Shell")
folder = fso.GetParentFolderName(WScript.ScriptFullName)
sh.CurrentDirectory = folder
sh.Run "node """ & folder & "\start-zh.mjs""", 0, True
