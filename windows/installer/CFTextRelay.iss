; CF-TextRelay — Windows One-Click Installer Script (Inno Setup 6)

#define MyAppName "CF-TextRelay"
#define MyAppVersion "1.0.2"
#define MyAppPublisher "CF-TextRelay Contributors"
#define MyAppURL "https://github.com/NandaNg314/CF-TextRelay"
#define MyAppExeName "CF-TextRelay.exe"
#define MyRunRegValue "CFTextRelay"

[Setup]
AppId={{6D69386B-7D3A-4E6D-9B4C-4F1D7C4D3140}
AppName={#MyAppName}
AppVersion={#MyAppVersion}
AppVerName={#MyAppName} {#MyAppVersion}
AppPublisher={#MyAppPublisher}
AppPublisherURL={#MyAppURL}
AppSupportURL={#MyAppURL}
AppUpdatesURL={#MyAppURL}
DefaultDirName={autopf}\CF-TextRelay
DefaultGroupName={#MyAppName}
DisableProgramGroupPage=yes
DisableDirPage=no
PrivilegesRequired=lowest
PrivilegesRequiredOverridesAllowed=dialog
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
OutputDir=..\dist
OutputBaseFilename=CF-TextRelay-Setup-v{#MyAppVersion}
SetupIconFile=..\assets\app.ico
UninstallDisplayIcon={app}\{#MyAppExeName}
UninstallDisplayName={#MyAppName}
WizardStyle=modern
WizardImageFile=..\assets\wizard-sidebar.bmp
WizardSmallImageFile=..\assets\wizard-small.bmp
Compression=lzma2/max
SolidCompression=yes
CloseApplications=force
CloseApplicationsFilter=*.exe
RestartApplications=no
ShowLanguageDialog=auto

[Languages]
Name: "chinesesimplified"; MessagesFile: "ChineseSimplified.isl"
Name: "english"; MessagesFile: "compiler:Default.isl"

[CustomMessages]
english.AutoStartProgram=Launch at Windows login (minimized to system tray)
english.WebView2MissingPrompt=Microsoft Edge WebView2 Runtime was not detected on this PC.%n%nContinue installing anyway? (The app will offer the official Microsoft download link on first launch.)
english.RemoveUserDataPrompt=Do you also want to remove local settings and WebView2 login cache?%n%nChoose No to keep your signed-in session for future reinstalls.
english.ServerPageTitle=Server Address
english.ServerPageDescription=Enter the URL of your own CF-TextRelay Worker deployment. You can change it later in %APPDATA%\CF-TextRelay\config.json.
english.ServerUrlLabel=Server URL:

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"
Name: "autostart"; Description: "{cm:AutoStartProgram}"; GroupDescription: "{cm:AdditionalIcons}"

[Files]
Source: "..\target\release\{#MyAppExeName}"; DestDir: "{app}"; Flags: ignoreversion

[Icons]
Name: "{autoprograms}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"
Name: "{autodesktop}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"; Tasks: desktopicon

[Registry]
; 开机自启动：仅在勾选任务时写入，卸载时无论当初如何开启都清理干净
Root: HKCU; Subkey: "Software\Microsoft\Windows\CurrentVersion\Run"; ValueType: string; ValueName: "{#MyRunRegValue}"; ValueData: """{app}\{#MyAppExeName}"" --minimized"; Flags: uninsdeletevalue; Tasks: autostart
Root: HKCU; Subkey: "Software\Microsoft\Windows\CurrentVersion\Run"; ValueType: none; ValueName: "{#MyRunRegValue}"; Flags: deletevalue uninsdeletevalue; Tasks: not autostart

[Run]
Filename: "{app}\{#MyAppExeName}"; Description: "{cm:LaunchProgram,{#StringChange(MyAppName, '&', '&&')}}"; Flags: nowait postinstall skipifsilent

[Code]
const
  WEBVIEW2_CLIENT_GUID = '{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}';

var
  ServerPage: TInputQueryWizardPage;

procedure InitializeWizard();
begin
  ServerPage := CreateInputQueryPage(
    wpSelectTasks,
    CustomMessage('ServerPageTitle'),
    CustomMessage('ServerPageDescription'),
    '');
  ServerPage.Add(CustomMessage('ServerUrlLabel'), False);
  ServerPage.Values[0] := 'https://relay.example.com';
end;

function NormalizeServerUrl(Raw: String): String;
begin
  Result := Trim(Raw);
  while (Length(Result) > 0) and (Result[Length(Result)] = '/') do
    Delete(Result, Length(Result), 1);
  if (Pos('https://', LowerCase(Result)) <> 1) and (Pos('http://', LowerCase(Result)) <> 1) then
    Result := 'https://' + Result;
  if (Result = 'https://') or (Result = 'http://') then
    Result := 'https://relay.example.com';
  StringChangeEx(Result, '\', '\\', True);
  StringChangeEx(Result, '"', '\"', True);
end;

procedure CurStepChanged(CurStep: TSetupStep);
var
  ConfigDir: String;
  ConfigPath: String;
  ServerUrl: String;
begin
  if CurStep = ssPostInstall then
  begin
    ConfigDir := ExpandConstant('{userappdata}\CF-TextRelay');
    ConfigPath := ConfigDir + '\config.json';
    if not FileExists(ConfigPath) then
    begin
      ServerUrl := NormalizeServerUrl(ServerPage.Values[0]);
      if ForceDirectories(ConfigDir) then
        SaveStringToFile(ConfigPath, '{"server_url": "' + ServerUrl + '"}', False);
    end;
  end;
end;

function IsWebView2Installed(): Boolean;
var
  Ver: String;
begin
  Result :=
    (RegQueryStringValue(HKLM, 'SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\' + WEBVIEW2_CLIENT_GUID, 'pv', Ver) and (Ver <> '') and (Ver <> '0.0.0.0')) or
    (RegQueryStringValue(HKLM, 'SOFTWARE\Microsoft\EdgeUpdate\Clients\' + WEBVIEW2_CLIENT_GUID, 'pv', Ver) and (Ver <> '') and (Ver <> '0.0.0.0')) or
    (RegQueryStringValue(HKCU, 'Software\Microsoft\EdgeUpdate\Clients\' + WEBVIEW2_CLIENT_GUID, 'pv', Ver) and (Ver <> '') and (Ver <> '0.0.0.0')) or
    (RegQueryStringValue(HKCU, 'Software\WOW6432Node\Microsoft\EdgeUpdate\Clients\' + WEBVIEW2_CLIENT_GUID, 'pv', Ver) and (Ver <> '') and (Ver <> '0.0.0.0'));
end;

procedure StopRunningAppIfAny();
var
  ResultCode: Integer;
  InstalledExe: String;
begin
  InstalledExe := ExpandConstant('{app}\{#MyAppExeName}');
  if FileExists(InstalledExe) then
  begin
    Exec(InstalledExe, '--quit', '', SW_HIDE, ewWaitUntilTerminated, ResultCode);
    Sleep(450);
  end;
end;

function InitializeSetup(): Boolean;
begin
  Result := True;
  if not IsWebView2Installed() then
  begin
    if not WizardSilent() then
    begin
      Result := MsgBox(CustomMessage('WebView2MissingPrompt'), mbConfirmation, MB_YESNO) = IDYES;
    end;
  end;
end;

function PrepareToInstall(var NeedsRestart: Boolean): String;
begin
  StopRunningAppIfAny();
  Result := '';
end;

function InitializeUninstall(): Boolean;
begin
  StopRunningAppIfAny();
  Result := True;
end;

procedure CurUninstallStepChanged(CurUninstallStep: TUninstallStep);
var
  ConfigDir: String;
  WebViewDir: String;
begin
  if CurUninstallStep = usPostUninstall then
  begin
    // 确保即使用户后来在托盘手动打开了开机自启，卸载时也能清理注册表残留
    RegDeleteValue(HKCU, 'Software\Microsoft\Windows\CurrentVersion\Run', '{#MyRunRegValue}');

    ConfigDir := ExpandConstant('{userappdata}\CF-TextRelay');
    WebViewDir := ExpandConstant('{localappdata}\CF-TextRelay');
    if (DirExists(ConfigDir) or DirExists(WebViewDir)) and (not UninstallSilent()) then
    begin
      if MsgBox(CustomMessage('RemoveUserDataPrompt'), mbConfirmation, MB_YESNO or MB_DEFBUTTON2) = IDYES then
      begin
        DelTree(ConfigDir, True, True, True);
        DelTree(WebViewDir, True, True, True);
      end;
    end;
  end;
end;
