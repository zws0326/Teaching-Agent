// The classroom is served by one local Python process. Opening an existing
// classroom does not put it in this launcher's Windows job.
using System;
using System.ComponentModel;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Net;
using System.Net.NetworkInformation;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Threading;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Windows.Forms;

[assembly: AssemblyTitle("Teaching Agent")]
[assembly: AssemblyDescription("Teaching Agent 本地教学课堂")]
[assembly: AssemblyProduct("Teaching Agent")]
[assembly: AssemblyVersion("4.2.2.0")]
[assembly: AssemblyFileVersion("4.2.2.0")]

internal sealed class AgentService : IDisposable
{
#if BUNDLED
    public const int Port = 4182;
#else
    public const int Port = 4181;
#endif
    public const string Product = "Teaching Agent V4.2";
    static string PrepareRoot()
    {
#if BUNDLED
        return Bundle.Prepare();
#else
        return Path.GetDirectoryName(typeof(AgentService).Assembly.Location);
#endif
    }
    static string Interpreter(string root)
    {
#if BUNDLED
        return Path.Combine(root, "python.exe");
#else
        var local = Path.Combine(root, ".venv", "Scripts", "python.exe");
        return File.Exists(local) ? local :
            Environment.GetEnvironmentVariable("TEACHING_PYTHON") ?? "python.exe";
#endif
    }
    public readonly string Home;
    readonly int port;
    Process worker;
    IntPtr job;

    public AgentService(int port)
    {
        this.port = port;
        Home = "http://127.0.0.1:" + port + "/";
    }

    [DllImport("kernel32.dll", SetLastError = true)]
    static extern IntPtr CreateJobObject(IntPtr attributes, string name);
    [DllImport("kernel32.dll", SetLastError = true)]
    static extern bool AssignProcessToJobObject(IntPtr job, IntPtr process);
    [DllImport("kernel32.dll")] static extern bool TerminateJobObject(IntPtr job, uint code);
    [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr handle);

    public bool OwnsServer { get { return worker != null && !worker.HasExited; } }

    string Read(string path)
    {
        var request = (HttpWebRequest)WebRequest.Create(Home + path);
        request.Proxy = null;
        request.KeepAlive = false;
        request.AllowAutoRedirect = false;
        request.Timeout = request.ReadWriteTimeout = 1100;
        using (var response = request.GetResponse())
        using (var reader = new StreamReader(response.GetResponseStream()))
        {
            var buffer = new char[16384];
            return new string(buffer, 0, reader.ReadBlock(buffer, 0, buffer.Length));
        }
    }

    bool Ready()
    {
        // A closed TCP port on Windows can spend seconds retrying a connect.
        // Only probe HTTP once a loopback listener actually exists.
        bool listening = false;
        foreach (var endpoint in IPGlobalProperties.GetIPGlobalProperties().GetActiveTcpListeners())
        {
            if (endpoint.Port == port && (IPAddress.IsLoopback(endpoint.Address)
                || endpoint.Address.Equals(IPAddress.Any) || endpoint.Address.Equals(IPAddress.IPv6Any)))
            {
                listening = true;
                break;
            }
        }
        if (!listening) return false;
        try
        {
            var response = new JavaScriptSerializer().DeserializeObject(Read("api/health"))
                as System.Collections.Generic.IDictionary<string,object>;
            object version;
            if (response != null && response.TryGetValue("product", out version)
                && Product.Equals(version) && Read("").Contains("<title>Teaching Agent</title>"))
                return true;
        }
        catch (WebException e)
        {
            if (e.Response != null) e.Response.Close();
            if (e.Status == WebExceptionStatus.ConnectFailure) return false;
            if (e.Status == WebExceptionStatus.Timeout) throw new InvalidOperationException(
                "本机课堂暂时没有响应，请稍后再试。已打开的课堂会保持运行。");
        }
        catch (ArgumentException) { }
        catch (InvalidOperationException) { }
        throw new InvalidOperationException("本机端口 " + port + " 上的服务与当前课堂不匹配。已保留原服务。");
    }

    public void Prepare()
    {
        if (Ready()) return;
        if (!OwnsServer)
        {
            string root = PrepareRoot();
            if (!File.Exists(Path.Combine(root, "teaching_agent", "__main__.py")))
                throw new InvalidOperationException("课堂文件不完整，请重新下载 Teaching Agent。");
            if (worker != null) worker.Dispose();
            if (job == IntPtr.Zero) job = CreateJobObject(IntPtr.Zero, null);
            if (job == IntPtr.Zero) throw new Win32Exception();
            var start = new ProcessStartInfo(Interpreter(root),
                "-B -X utf8 -m teaching_agent --no-browser --port " + port) {
                WorkingDirectory = root, UseShellExecute = false, CreateNoWindow = true
            };
#if BUNDLED
            start.EnvironmentVariables["TEACHING_AGENT_BUNDLED"] = "1";
            start.EnvironmentVariables.Remove("DEEPSEEK_API_KEY");
            start.EnvironmentVariables.Remove("TEACH_KEY_FILE");
#endif
            worker = Process.Start(start);
            if (!AssignProcessToJobObject(job, worker.Handle))
            {
                var cause = new Win32Exception();
                if (!worker.HasExited) worker.Kill();
                throw cause;
            }
        }
        var elapsed = Stopwatch.StartNew();
        while (elapsed.Elapsed.TotalSeconds < 45)
        {
            Thread.Sleep(180);
            if (Ready()) return;
            if (!OwnsServer) throw new InvalidOperationException(
                "课堂启动失败，请检查本机运行环境或重新下载最新版本。");
        }
        throw new InvalidOperationException("课堂正在准备，请稍后从托盘再打开一次。");
    }

    public void Dispose()
    {
        if (job != IntPtr.Zero)
        {
            TerminateJobObject(job, 0);
            CloseHandle(job);
            job = IntPtr.Zero;
        }
        if (worker != null) { worker.Dispose(); worker = null; }
    }
}

internal sealed class TeachingAgent : Form
{
    const string Title = "Teaching Agent";
    const string Lesson = "?teacher=open";
    readonly AgentService app = new AgentService(AgentService.Port);
    readonly NotifyIcon tray = new NotifyIcon();
    readonly System.Windows.Forms.Timer timer = new System.Windows.Forms.Timer { Interval = 250 };
    bool opening;
    DeepSeekSettings settings;

    [DllImport("user32.dll")] static extern bool SetProcessDPIAware();

    void Configure(bool initial)
    {
        if (settings != null) { settings.Activate(); return; }
        using (var dialog = new DeepSeekSettings(initial))
        {
            settings = dialog;
            if (dialog.ShowDialog() == DialogResult.OK && !initial)
                tray.ShowBalloonTip(2300, Title, "已保存，下一次提问会使用新密钥。", ToolTipIcon.Info);
            settings = null;
        }
    }

    [STAThread]
    static void Main()
    {
        bool first;
        using (var request = new EventWaitHandle(false, EventResetMode.AutoReset,
            @"Local\TeachingAgent.Open." + AgentService.Port, out first))
        {
            if (!first) { request.Set(); return; }
            SetProcessDPIAware();
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            using (var window = new TeachingAgent(request)) Application.Run(window);
        }
    }

    TeachingAgent(EventWaitHandle request)
    {
        AutoScaleMode = AutoScaleMode.None;
        Text = tray.Text = Title;
        Icon = tray.Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        StartPosition = FormStartPosition.CenterScreen;
        FormBorderStyle = FormBorderStyle.FixedDialog;
        ControlBox = ShowInTaskbar = false;
        BackColor = Color.FromArgb(252, 251, 248);
        ClientSize = UiMetrics.Box(320, 96);
        Controls.Add(new Label {
            Text = "正在打开课堂…", ForeColor = Color.FromArgb(23, 52, 116),
            Font = new Font("Microsoft YaHei UI", 13), AutoSize = true, Location = UiMetrics.At(76, 24)
        });
        Controls.Add(new PictureBox { Image = Icon.ToBitmap(), Location = UiMetrics.At(28, 21),
            Size = UiMetrics.Box(32, 32), SizeMode = PictureBoxSizeMode.Zoom });
        Controls.Add(new ProgressBar { Style = ProgressBarStyle.Marquee, MarqueeAnimationSpeed = 24,
            Location = UiMetrics.At(28, 65), Size = UiMetrics.Box(264, 5) });
        var menu = new ContextMenuStrip();
        menu.Items.Add("打开课堂", null, (s,e) => Open(Lesson));
        menu.Items.Add("自由课堂", null, (s,e) => Open("?page=classroom"));
        menu.Items.Add("绘图备课", null, (s,e) => Open("?studio=drawing"));
        menu.Items.Add(new ToolStripSeparator());
        menu.Items.Add("配置 DeepSeek API Key…", null, (s,e) => Configure(false));
        menu.Items.Add("产品手记与演示词", null, (s,e) => Open("guide.html"));
        menu.Items.Add(new ToolStripSeparator());
        var exit = menu.Items.Add("退出启动器", null, (s,e) => {
            if (opening) return;
            if (app.OwnsServer && MessageBox.Show("退出会停止本次启动的课堂服务，内存中的对话和板书将清空。确定退出吗？",
                Title, MessageBoxButtons.OKCancel, MessageBoxIcon.Question,
                MessageBoxDefaultButton.Button2) != DialogResult.OK) return;
            Close();
        });
        menu.Opening += (s,e) => exit.Text = app.OwnsServer ? "退出并停止课堂服务" : "退出启动器";
        tray.ContextMenuStrip = menu;
        tray.DoubleClick += (s,e) => Open(Lesson);
        timer.Tick += (s,e) => { if (request.WaitOne(0)) Open(Lesson); };
        Shown += (s,e) => {
            Hide();
            tray.Visible = true;
            if (!KeyStore.Configured) Configure(true);
            timer.Start();
            Open(Lesson);
        };
    }

    async void Open(string route)
    {
        if (opening) return;
        opening = true;
        try
        {
            var work = Task.Run(() => app.Prepare());
            if (await Task.WhenAny(work, Task.Delay(650)) != work) Show();
            await work;
            Hide();
            var address = app.Home + (route.StartsWith("?") ? "desktop.html" : "") + route;
            Process.Start(new ProcessStartInfo(address) { UseShellExecute = true });
        }
        catch (Exception ex)
        {
            Hide();
            MessageBox.Show(ex.Message, Title, MessageBoxButtons.OK, MessageBoxIcon.Warning);
        }
        finally { opening = false; }
    }

    protected override void Dispose(bool disposing)
    {
        if (disposing)
        {
            timer.Dispose();
            tray.Dispose();
            app.Dispose();
        }
        base.Dispose(disposing);
    }
}
