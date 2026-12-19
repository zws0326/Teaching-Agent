using System;
using System.Drawing;
using System.IO;
using System.Security.Cryptography;
using System.Text;
using System.Windows.Forms;

// Windows scales point fonts for a DPI-aware process. Match all design
// distances to that same system DPI before WinForms creates any controls.
internal static class UiMetrics
{
    static readonly float factor = ReadScale();
    static float ReadScale()
    {
        using (Graphics display = Graphics.FromHwnd(IntPtr.Zero)) return display.DpiX / 96F;
    }
    public static int Px(int n) { return (int)Math.Round(n * factor); }
    public static Point At(int x, int y) { return new Point(Px(x), Px(y)); }
    public static Size Box(int w, int h) { return new Size(Px(w), Px(h)); }
}

internal static class KeyStore
{
    public static readonly string Root = Path.Combine(
        Environment.GetEnvironmentVariable("LOCALAPPDATA") ??
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Teaching Agent");
    public static readonly string FileName = Path.Combine(Root, "deepseek.bin");

    public static bool Configured
    {
        get
        {
            if (!File.Exists(FileName)) return false;
            try
            {
                byte[] data = ProtectedData.Unprotect(File.ReadAllBytes(FileName), null,
                    DataProtectionScope.CurrentUser);
                try { return data.Length > 0; }
                finally { Array.Clear(data, 0, data.Length); }
            }
            catch (CryptographicException) { return false; }
            catch (IOException) { return false; }
            catch (UnauthorizedAccessException) { return false; }
        }
    }

    public static void Save(string value)
    {
        Directory.CreateDirectory(Root);
        var temp = Path.Combine(Root, Guid.NewGuid().ToString("N") + ".tmp");
        byte[] data = Encoding.UTF8.GetBytes(value);
        try
        {
            File.WriteAllBytes(temp, ProtectedData.Protect(data, null, DataProtectionScope.CurrentUser));
            if (File.Exists(FileName)) File.Replace(temp, FileName, null);
            else File.Move(temp, FileName);
        }
        finally
        {
            Array.Clear(data, 0, data.Length);
            if (File.Exists(temp)) File.Delete(temp);
        }
    }
}

internal sealed class DeepSeekSettings : Form
{
    readonly TextBox field;
    readonly Label hint;
    readonly Button save;
    readonly Color ink = Color.FromArgb(18, 34, 68);
    readonly Color blue = Color.FromArgb(26, 74, 192);
    readonly Color muted = Color.FromArgb(84, 99, 126);
    readonly string help;
    public DeepSeekSettings(bool initial)
    {
        Text = "Teaching Agent";
        Icon = Icon.ExtractAssociatedIcon(typeof(DeepSeekSettings).Assembly.Location);
        AutoScaleMode = AutoScaleMode.None;
        FormBorderStyle = FormBorderStyle.FixedDialog;
        MaximizeBox = MinimizeBox = false;
        StartPosition = FormStartPosition.CenterScreen;
        Font = new Font("Microsoft YaHei UI", 10F, FontStyle.Regular, GraphicsUnit.Point);
        BackColor = Color.White;
        ForeColor = ink;
        ClientSize = UiMetrics.Box(462, 245);
        var title = new Label {Text = "DeepSeek API Key", AutoSize = true,
            Font = new Font(Font.FontFamily, 15F, FontStyle.Bold), Location = UiMetrics.At(61, 25)};
        var logo = new PictureBox {Image = Icon.ToBitmap(), SizeMode = PictureBoxSizeMode.Zoom,
            Location = UiMetrics.At(26, 26), Size = UiMetrics.Box(29, 29)};
        help = KeyStore.Configured ? "已保存。粘贴新密钥即可更换，原有对话会保留。" :
            "密钥仅在当前 Windows 账户下加密保存。";
        hint = new Label {Text = help, AutoSize = false, ForeColor = muted,
            Location = UiMetrics.At(24, 68), Size = UiMetrics.Box(421, 29)};
        var border = new Panel {Location = UiMetrics.At(26, 105), Size = UiMetrics.Box(410, 44), BackColor = blue};
        var inner = new Panel {BackColor = Color.FromArgb(248, 250, 255), Dock = DockStyle.Fill};
        border.Padding = new Padding(1);
        border.Controls.Add(inner);
        field = new TextBox {Location = UiMetrics.At(12, 10), Width = UiMetrics.Px(384), BorderStyle = BorderStyle.None,
            BackColor = inner.BackColor, ForeColor = ink, UseSystemPasswordChar = true, TabIndex = 0,
            Font = new Font("Segoe UI", 11F)};
        inner.Controls.Add(field);
        var cancel = ButtonFor(initial ? "稍后设置" : "取消", 234, false);
        cancel.DialogResult = DialogResult.Cancel;
        cancel.TabIndex = 2;
        save = ButtonFor("保存", 342, true);
        save.TabIndex = 1;
        save.Click += SaveClicked;
        AcceptButton = save;
        CancelButton = cancel;
        field.TextChanged += (s,e) => { hint.Text = help; hint.ForeColor = muted; };
        Controls.AddRange(new Control[] {border, logo, title, hint, save, cancel});
        Shown += (s,e) => { Activate(); field.Focus(); };
    }
    Button ButtonFor(string label, int x, bool primary)
    {
        var button = new Button {Text = label, Location = UiMetrics.At(x, 177), Size = UiMetrics.Box(94, 40),
            FlatStyle = FlatStyle.Flat, BackColor = primary ? blue : Color.White,
            ForeColor = primary ? Color.White : muted, Cursor = Cursors.Hand};
        button.FlatAppearance.BorderSize = primary ? 0 : 1;
        button.FlatAppearance.BorderColor = Color.FromArgb(211, 218, 233);
        return button;
    }
    void SaveClicked(object sender, EventArgs e)
    {
        var value = field.Text.Trim();
        if (value.Length == 0 || Array.Exists(value.ToCharArray(), c => c < 33 || c > 126))
        {
            hint.ForeColor = Color.Firebrick;
            hint.Text = "请粘贴完整的 API Key，去掉空格和其他说明文字。";
            field.Focus();
            return;
        }
        try { KeyStore.Save(value); }
        catch (Exception)
        {
            hint.ForeColor = Color.Firebrick;
            hint.Text = "密钥保存失败，请检查当前用户的本地文件夹权限。";
            return;
        }
        field.Clear();
        DialogResult = DialogResult.OK;
        Close();
    }
}
