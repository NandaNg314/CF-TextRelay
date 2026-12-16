; CF-TextRelay — Simplified Chinese language file for Inno Setup 6

[LangOptions]
LanguageName=简体中文
LanguageID=$0804
LanguageCodePage=936
DialogFontName=Microsoft YaHei UI
DialogFontSize=9
WelcomeFontName=Microsoft YaHei UI
WelcomeFontSize=14

[Messages]
SetupAppTitle=安装程序
SetupWindowTitle=安装 - %1
UninstallAppTitle=卸载
UninstallAppFullTitle=卸载 %1

InformationTitle=提示
ConfirmTitle=确认
ErrorTitle=错误

SetupLdrStartupMessage=即将安装 %1，是否继续？
LdrCannotCreateTemp=无法创建临时文件，安装已中止
LdrCannotExecTemp=无法在临时目录中执行文件，安装已中止
HelpTextNote=

LastErrorMessage=%1。%n%n错误 %2：%3
SetupFileMissing=安装目录中缺少文件 %1，请检查或重新获取安装包。
SetupFileCorrupt=安装文件已损坏，请重新获取安装包。
SetupFileCorruptOrWrongVer=安装文件已损坏或与当前安装程序版本不兼容。
InvalidParameter=命令行包含无效参数：%n%n%1
SetupAlreadyRunning=安装程序已在运行中。
WindowsVersionNotSupported=本程序不支持当前系统的 Windows 版本。
WindowsServicePackRequired=本程序需要 %1 Service Pack %2 或更高版本。
NotOnThisPlatform=本程序无法在 %1 上运行。
OnlyOnThisPlatform=本程序必须在 %1 上运行。
OnlyOnTheseArchitectures=本程序仅支持以下处理器架构的 Windows 系统：%n%n%1
WinVersionTooLowError=本程序需要 %1 版本 %2 或更高版本。
WinVersionTooHighError=本程序无法在 %1 版本 %2 或更高版本上运行。
AdminPrivilegesRequired=安装本程序需要管理员权限。
PowerUserPrivilegesRequired=安装本程序需要管理员或 Power Users 组权限。
SetupAppRunningError=检测到 %1 正在运行。%n%n请先关闭它，然后点击“确定”继续，或点击“取消”退出。
UninstallAppRunningError=检测到 %1 正在运行。%n%n请先关闭它，然后点击“确定”继续，或点击“取消”退出。

PrivilegesRequiredOverrideTitle=选择安装模式
PrivilegesRequiredOverrideInstruction=请选择安装模式
PrivilegesRequiredOverrideText1=%1 可以为所有用户安装（需要管理员权限），或仅为当前用户安装。
PrivilegesRequiredOverrideText2=%1 可以仅为当前用户安装，或为所有用户安装（需要管理员权限）。
PrivilegesRequiredOverrideAllUsers=为所有用户安装(&A)
PrivilegesRequiredOverrideAllUsersRecommended=为所有用户安装(&A)（推荐）
PrivilegesRequiredOverrideCurrentUser=仅为我安装(&M)
PrivilegesRequiredOverrideCurrentUserRecommended=仅为我安装(&M)（推荐）

ErrorCreatingDir=无法创建目录“%1”
ErrorTooManyFilesInDir=无法在目录“%1”中创建文件，因为该目录文件数量过多

ExitSetupTitle=退出安装
ExitSetupMessage=安装尚未完成。如果现在退出，程序将不会被安装。%n%n你可以稍后重新运行安装程序。%n%n确定要退出安装吗？
AboutSetupMenuItem=关于安装程序(&A)...
AboutSetupTitle=关于安装程序
AboutSetupMessage=%1 版本 %2%n%3%n%n主页：%n%4
AboutSetupNote=
TranslatorNote=

ButtonBack=< 上一步(&B)
ButtonNext=下一步(&N) >
ButtonInstall=立即安装(&I)
ButtonOK=确定
ButtonCancel=取消
ButtonYes=是(&Y)
ButtonYesToAll=全部是(&A)
ButtonNo=否(&N)
ButtonNoToAll=全部否(&O)
ButtonFinish=完成(&F)
ButtonBrowse=浏览(&B)...
ButtonWizardBrowse=浏览(&R)...
ButtonNewFolder=新建文件夹(&M)

SelectLanguageTitle=选择安装语言
SelectLanguageLabel=请选择安装过程中使用的语言。

ClickNext=点击“下一步”继续，或点击“取消”退出安装。
BeveledLabel=
BrowseDialogTitle=浏览文件夹
BrowseDialogLabel=请从下方列表中选择一个文件夹，然后点击“确定”。
NewFolderName=新建文件夹

WelcomeLabel1=欢迎安装 [name]
WelcomeLabel2=本向导将在你的电脑上安装 [name/ver]。%n%n安装完成后支持最小化驻留系统托盘与开机静默自启；全局快捷键默认关闭，可在托盘菜单中随时开启。

WizardSelectDir=选择安装位置
SelectDirDesc=你要将 [name] 安装到哪个目录？
SelectDirLabel3=安装程序将把 [name] 安装到以下文件夹中。
SelectDirBrowseLabel=点击“下一步”继续。如需更改目录，请点击“浏览”。
DiskSpaceGBLabel=至少需要 [gb] GB 可用磁盘空间。
DiskSpaceMBLabel=至少需要 [mb] MB 可用磁盘空间。
CannotInstallToNetworkDrive=无法安装到网络驱动器。
CannotInstallToUNCPath=无法安装到 UNC 路径。
InvalidPath=请输入包含盘符的完整路径，例如：%n%nC:\APP
InvalidDrive=所选驱动器或路径不存在或不可访问，请重新选择。
DiskSpaceWarningTitle=磁盘空间不足
DiskSpaceWarning=安装至少需要 %1 KB 可用空间，但当前所选驱动器仅剩 %2 KB。%n%n是否仍要继续？
DirNameTooLong=文件夹名称或路径过长。
InvalidDirName=文件夹名称无效。
BadDirName32=文件夹名称不能包含以下字符：%n%n%1
DirExistsTitle=目录已存在
DirExists=目录：%n%n%1%n%n已存在，是否仍要安装到此目录？
DirDoesntExistTitle=目录不存在
DirDoesntExist=目录：%n%n%1%n%n不存在，是否创建该目录？

WizardSelectTasks=选择附加选项
SelectTasksDesc=安装过程中需要执行哪些附加设置？
SelectTasksLabel2=勾选希望安装程序为你配置的选项，然后点击“下一步”。

WizardReady=准备安装
ReadyLabel1=安装程序已准备好在你的电脑上安装 [name]。
ReadyLabel2a=点击“立即安装”开始安装，如需调整选项请点击“上一步”。
ReadyLabel2b=点击“立即安装”开始安装。
ReadyMemoUserInfo=用户信息：
ReadyMemoDir=目标目录：
ReadyMemoType=安装类型：
ReadyMemoComponents=已选组件：
ReadyMemoGroup=开始菜单文件夹：
ReadyMemoTasks=附加选项：

WizardPreparing=正在准备安装
PreparingDesc=正在准备安装 [name]。
PreviousInstallNotCompleted=此前有未完成的安装或卸载，需要重启电脑后重新运行本安装程序。
CannotContinue=安装无法继续，请点击“取消”退出。
ApplicationsFound=检测到以下正在运行的程序占用了需要更新的文件，建议允许安装程序自动关闭它们。
ApplicationsFound2=检测到以下正在运行的程序占用了需要更新的文件，建议允许安装程序自动关闭它们，安装完成后将自动重启。
CloseApplications=自动关闭相关程序(&A)
DontCloseApplications=不关闭相关程序(&D)
ErrorCloseApplications=无法自动关闭所有相关程序，请手动关闭后继续。
PrepareToInstallNeedsRestart=需要重启电脑后继续安装 [name]，是否立即重启？

WizardInstalling=正在安装
InstallingLabel=正在安装 [name]，请稍候...

FinishedHeadingLabel=[name] 安装完成
FinishedLabelNoIcons=已在你的电脑上成功安装 [name]。
FinishedLabel=已在你的电脑上成功安装 [name]。点击关闭按钮时将自动驻留右下角系统托盘。
ClickFinish=点击“完成”退出安装向导。
FinishedRestartLabel=需要重启电脑以完成 [name] 的安装，是否立即重启？
FinishedRestartMessage=需要重启电脑以完成 [name] 的安装。%n%n是否立即重启？
YesRadio=是，立即重启电脑(&Y)
NoRadio=否，稍后手动重启(&N)
RunEntryExec=启动 %1
RunEntryShellExec=查看 %1

SetupAborted=安装未完成。%n%n请排查问题后重新运行安装程序。
StatusClosingApplications=正在关闭运行中的程序...
StatusCreateDirs=正在创建目录...
StatusExtractFiles=正在释放程序文件...
StatusDownloadFiles=正在下载文件...
StatusCreateIcons=正在创建快捷方式...
StatusCreateIniEntries=正在写入配置...
StatusCreateRegistryEntries=正在写入注册表项...
StatusRegisterFiles=正在注册文件...
StatusSavingUninstall=正在保存卸载信息...
StatusRunProgram=正在完成安装...
StatusRestartingApplications=正在重启应用程序...
StatusRollback=正在回滚更改...

UninstallNotFound=找不到文件“%1”，无法卸载。
UninstallOpenError=无法打开文件“%1”，无法卸载
UninstallUnsupportedVer=卸载日志文件“%1”格式不受当前卸载程序支持
UninstallUnknownEntry=卸载日志中存在未知条目（%1）
ConfirmUninstall=确定要彻底卸载 %1 及其组件吗？
UninstallOnlyOnWin64=此程序仅支持在 64 位 Windows 上卸载。
OnlyAdminCanUninstall=卸载此程序需要管理员权限。
UninstallStatusLabel=正在从电脑中卸载 %1，请稍候...
UninstalledAll=已成功从你的电脑中卸载 %1。
UninstalledMost=%1 卸载完成。%n%n部分文件或数据目录未能自动移除，可按需手动删除。
UninstalledAndNeedsRestart=需要重启电脑以完成 %1 的卸载，是否立即重启？
UninstallDataCorrupted=文件“%1”已损坏，无法卸载
WizardUninstalling=正在卸载
StatusUninstalling=正在卸载 %1...
ShutdownBlockReasonInstallingApp=正在安装 %1。
ShutdownBlockReasonUninstallingApp=正在卸载 %1。

[CustomMessages]
NameAndVersion=%1 版本 %2
AdditionalIcons=快捷方式与启动选项：
CreateDesktopIcon=创建桌面快捷方式(&D)
UninstallProgram=卸载 %1
LaunchProgram=立即启动 %1
AutoStartProgram=开机自动启动（静默最小化到系统托盘）
WebView2MissingPrompt=未检测到 Microsoft Edge WebView2 Runtime。程序运行依赖该系统组件。%n%n是否仍要继续安装？（安装完成后首次启动程序时会引导前往微软官方页面下载）
RemoveUserDataPrompt=是否同时删除本地配置文件与 WebView2 登录态缓存？%n%n选择“否”将保留当前登录状态，便于下次重新安装时免密登录。
ServerPageTitle=服务器地址
ServerPageDescription=请输入你自己部署的 CF-TextRelay Worker 地址。安装后也可在 %APPDATA%\CF-TextRelay\config.json 中修改。
ServerUrlLabel=服务器地址：
