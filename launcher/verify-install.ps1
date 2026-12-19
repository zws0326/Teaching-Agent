# Run with Windows PowerShell 5.1 in a fresh process.
param(
    [string]$Exe = (Join-Path $PSScriptRoot '..\release\Teaching-Agent.exe'),
    [int]$InspectSeconds = 0
)
$ErrorActionPreference = 'Stop'
$exePath = (Resolve-Path -LiteralPath $Exe).Path
$checksum = Join-Path (Split-Path -Parent $exePath) 'SHA256SUMS.txt'
$line = Get-Content -LiteralPath $checksum -Encoding ASCII | Where-Object { $_ -match '^[0-9a-f]{64}  Teaching-Agent\.exe$' }
if (@($line).Count -ne 1 -or (Get-FileHash -LiteralPath $exePath -Algorithm SHA256).Hash -ne $line.Substring(0,64)) {
    throw 'Release checksum mismatch'
}
if (-not [Environment]::Is64BitOperatingSystem) { throw 'Windows x64 required' }
if ($PSVersionTable.PSEdition -ne 'Desktop') { throw 'Use Windows PowerShell (powershell.exe)' }
$oldLocal = $env:LOCALAPPDATA
$root = [IO.Path]::GetFullPath([IO.Path]::GetTempPath())
$testRoot = Join-Path $root ('TeachingAgent-Test-' + [Guid]::NewGuid().ToString('N'))
$env:LOCALAPPDATA = $testRoot
$client = New-Object System.Net.WebClient
$client.Proxy = $null
$client.Encoding = [Text.Encoding]::UTF8
function Read-ClassroomJson([string]$endpoint) {
    return ($client.DownloadString($server.Home + $endpoint) | ConvertFrom-Json)
}
try {
    $assembly = [Reflection.Assembly]::LoadFrom($exePath)
    $service = $assembly.GetType('AgentService', $true)
    $store = $assembly.GetType('KeyStore', $true)
    if ($store::Root -ne (Join-Path $testRoot 'Teaching Agent')) {throw 'Profile isolation unavailable'}
    $portInUse = [Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties().GetActiveTcpListeners() |
        Where-Object { $_.Port -eq $service::Port }
    if ($portInUse) { Write-Warning 'Port 4182 already has a listener. Check the existing application before launch.' }
    for ($round=1; $round -le 2; $round++) {
        $tcp = New-Object Net.Sockets.TcpListener([Net.IPAddress]::Loopback, 0)
        $tcp.Start()
        $port = [int]$tcp.LocalEndpoint.Port
        $tcp.Stop()
        $server = [Activator]::CreateInstance($service, [object[]]@($port))
        try {
            $server.Prepare()
            if (-not $server.OwnsServer) { throw 'Did not start a private instance' }
            $state = Read-ClassroomJson 'api/health'
            if ($state.configured -ne ($round -eq 2)) { throw 'Local credential state did not persist as expected' }
            if ($round -eq 1) {
                $store::Save([Guid]::NewGuid().ToString('N'))
                $wait = [Diagnostics.Stopwatch]::StartNew()
                while (-not (Read-ClassroomJson 'api/health').configured) {
                    if ($wait.Elapsed.TotalSeconds -gt 8) { throw 'New key was not detected' }
                    Start-Sleep -Milliseconds 200
                }
            }
            foreach ($path in @('desktop.html','desktop.js','guide.html','type/noto-sans-sc.woff2','type/book-sc.woff2','type/pen-4e00.woff2','ink/paths.json')) {
                if ($client.DownloadData($server.Home + $path).Length -eq 0) {throw "Missing resource $path"}
            }
            $catalog = Read-ClassroomJson 'library/catalog.json'
            if (@($catalog.courses).Count -lt 2) { throw 'Missing sample course' }
            $pages = 0
            foreach ($book in $catalog.courses) {
                foreach ($chapter in $book.chapters) {
                    $lesson = Read-ClassroomJson ('library/' + $chapter.file)
                    $slides = Read-ClassroomJson ('pages/' + $chapter.file)
                    if (-not $lesson.nodes -or -not $slides.pages) {throw 'Empty chapter'}
                    $pages += @($slides.pages).Count
                }
            }
            $gallery = Read-ClassroomJson 'api/drawing'
            $diagrams = @($gallery.previews).Count
            if ($diagrams -lt 12 -or $diagrams -ne @($gallery.pack.examples).Count) {throw 'Incomplete drawing pack'}
            $socket = New-Object Net.WebSockets.ClientWebSocket
            $timeout = New-Object Threading.CancellationTokenSource(10000)
            try {
                $socket.Options.SetRequestHeader('Origin', $server.Home.TrimEnd('/'))
                $socket.Options.Proxy = $null
                $uri = [uri]($server.Home.Replace('http://','ws://') + 'api/classroom')
                $null = $socket.ConnectAsync($uri, $timeout.Token).GetAwaiter().GetResult()
                $msg = [ArraySegment[byte]]::new([Text.Encoding]::UTF8.GetBytes('{"type":"hello","scope":null}'))
                $null = $socket.SendAsync($msg, [Net.WebSockets.WebSocketMessageType]::Text, $true, $timeout.Token).GetAwaiter().GetResult()
                $buf = [ArraySegment[byte]]::new([byte[]]::new(65536))
                $reply = $socket.ReceiveAsync($buf, $timeout.Token).GetAwaiter().GetResult()
                $welcome = [Text.Encoding]::UTF8.GetString($buf.Array,0,$reply.Count) | ConvertFrom-Json
                if ($welcome.type -ne 'ready' -or -not $welcome.configured) {throw 'Classroom handshake failed'}
            } finally { $socket.Dispose(); $timeout.Dispose() }
            Write-Output "PASS $round/2    $pages pages    $diagrams diagrams    fonts    WebSocket    encrypted settings"
            if ($round -eq 2 -and $InspectSeconds -gt 0) {
                Write-Output ("Preview for " + $InspectSeconds + " seconds. No model calls. " + $server.Home + "desktop.html?teacher=open")
                Start-Sleep -Seconds $InspectSeconds
            }
        } finally { $server.Dispose() }
    }
    Write-Output 'PASS: local installation. No provider request was made. The teacher can enter their own key in the tray.'
} finally {
    $client.Dispose()
    $env:LOCALAPPDATA = $oldLocal
    if (Test-Path -LiteralPath $testRoot -PathType Container) {
        $resolved = (Resolve-Path -LiteralPath $testRoot).Path
        if ($resolved -ne $testRoot -or [IO.Path]::GetDirectoryName($resolved) -ne $root.TrimEnd('\') -or
            [IO.Path]::GetFileName($resolved) -notmatch '^TeachingAgent-Test-[a-f0-9]{32}$') { throw 'Unexpected test path' }
        Start-Sleep -Milliseconds 350
        Remove-Item -LiteralPath $resolved -Recurse -Force
    }
}
