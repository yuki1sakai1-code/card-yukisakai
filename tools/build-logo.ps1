# タイトルロゴ生成: DRAGON & WIZARDS  ->  game/images/logo.png (透過PNG)
#   powershell -ExecutionPolicy Bypass -File tools\build-logo.ps1
#   -Font でタイトル文字のフォントを変更できる (既定: Castellar)
param([string]$Font = 'Castellar', [string]$Out = '')
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
if (-not $Out) { $Out = Join-Path $root 'game\images\logo.png' }

Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @'
using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Drawing.Text;

public static class LogoBuilder {
  const int W = 1400, H = 750, SS = 2;   // SS: スーパーサンプリング倍率

  static GraphicsPath TextPath(string text, string family, FontStyle style, float size, float tracking, float cx, float cy) {
    var path = new GraphicsPath();
    var sf = new StringFormat(StringFormat.GenericTypographic);
    using (var bmp = new Bitmap(4, 4)) using (var g = Graphics.FromImage(bmp)) {
      float total = 0; var ws = new float[text.Length];
      using (var f = new Font(family, size, style, GraphicsUnit.Pixel)) {
        for (int i = 0; i < text.Length; i++) {
          ws[i] = g.MeasureString(text[i].ToString(), f, 100000, sf).Width;
          if (text[i] == ' ') ws[i] = size * 0.35f;
          total += ws[i] + (i < text.Length - 1 ? tracking : 0);
        }
      }
      float x = cx - total / 2;
      using (var ff = new FontFamily(family))
      for (int i = 0; i < text.Length; i++) {
        if (text[i] != ' ') path.AddString(text[i].ToString(), ff, (int)style, size, new PointF(x, cy - size * 0.62f), sf);
        x += ws[i] + tracking;
      }
    }
    return path;
  }

  static void FancyText(Graphics g, GraphicsPath p, Color top, Color mid, Color bot, Color rim, float outline) {
    RectangleF b = p.GetBounds();
    // 外側の影＋暗い縁取り
    using (var m = new Matrix()) {
      m.Translate(0, 9);
      using (var sp = (GraphicsPath)p.Clone()) {
        sp.Transform(m);
        using (var pen = new Pen(Color.FromArgb(170, 0, 0, 0), outline + 8) { LineJoin = LineJoin.Round }) g.DrawPath(pen, sp);
      }
    }
    using (var pen = new Pen(Color.FromArgb(255, 20, 10, 40), outline + 10) { LineJoin = LineJoin.Round }) g.DrawPath(pen, p);
    using (var pen = new Pen(rim, outline) { LineJoin = LineJoin.Round }) g.DrawPath(pen, p);
    using (var pen = new Pen(Color.FromArgb(255, 20, 10, 40), 3) { LineJoin = LineJoin.Round }) g.DrawPath(pen, p);
    // 本体グラデーション（上=明, 中央に濃い折り返し, 下=暗）
    using (var br = new LinearGradientBrush(new RectangleF(b.X, b.Y, b.Width, b.Height), top, bot, 90f)) {
      var cb = new ColorBlend(4);
      cb.Colors = new[] { top, mid, Color.FromArgb(255, (mid.R * 3) / 5, (mid.G * 3) / 5, (mid.B * 3) / 5), bot };
      cb.Positions = new[] { 0f, 0.48f, 0.52f, 1f };
      br.InterpolationColors = cb;
      g.FillPath(br, p);
    }
    // 上半分のハイライト
    var state = g.Save();
    g.SetClip(p, CombineMode.Intersect);
    using (var hl = new LinearGradientBrush(new RectangleF(b.X, b.Y, b.Width, b.Height * 0.5f), Color.FromArgb(140, 255, 255, 255), Color.FromArgb(0, 255, 255, 255), 90f))
      g.FillRectangle(hl, b.X, b.Y, b.Width, b.Height * 0.5f);
    g.Restore(state);
  }

  static void Glow(Graphics g, GraphicsPath p, Color c, int layers) {
    for (int i = layers; i >= 1; i--) {
      using (var pen = new Pen(Color.FromArgb(Math.Max(4, 34 - i * 3), c), i * 7) { LineJoin = LineJoin.Round }) g.DrawPath(pen, p);
    }
  }

  static GraphicsPath Wing(float cx, float cy, int dir, float scale) {
    // 羽根3枚を重ねた翼（dir: -1=左, 1=右）
    var gp = new GraphicsPath();
    float[] len = { 330, 290, 235 };
    float[] ang = { -8, 12, 30 };
    float[] thick = { 52, 46, 38 };
    for (int i = 0; i < 3; i++) {
      float L = len[i] * scale, T = thick[i] * scale;
      double a = ang[i] * Math.PI / 180.0;
      float ex = cx + dir * (float)(Math.Cos(a) * L), ey = cy + (float)(Math.Sin(a) * L) - 8 * scale;
      var pts = new PointF[] {
        new PointF(cx + dir * 30, cy - T * 0.2f + i * 10 * scale),
        new PointF(cx + dir * L * 0.45f, cy - T * 1.0f + (ey - cy) * 0.35f),
        new PointF(ex, ey),
        new PointF(cx + dir * L * 0.50f, cy + T * 0.25f + (ey - cy) * 0.55f),
      };
      gp.StartFigure();
      gp.AddCurve(new[] { pts[0], pts[1], pts[2] }, 0.45f);
      gp.AddCurve(new[] { pts[2], pts[3], new PointF(cx + dir * 30, cy + T * 0.7f + i * 10 * scale) }, 0.45f);
      gp.CloseFigure();
    }
    return gp;
  }

  static void Emblem(Graphics g, float cx, float cy) {
    // 翼
    foreach (int dir in new[] { -1, 1 }) {
      using (var wp = Wing(cx, cy + 6, dir, 1.0f)) {
        var b = wp.GetBounds();
        using (var br = new LinearGradientBrush(b, Color.FromArgb(255, 255, 238, 170), Color.FromArgb(255, 150, 96, 24), 90f))
          g.FillPath(br, wp);
        using (var pen = new Pen(Color.FromArgb(255, 30, 16, 50), 5) { LineJoin = LineJoin.Round }) g.DrawPath(pen, wp);
        using (var pen = new Pen(Color.FromArgb(200, 255, 250, 220), 1.6f) { LineJoin = LineJoin.Round }) g.DrawPath(pen, wp);
      }
    }
    // 魔法陣の輪＋宝珠
    float R = 76;
    using (var br = new SolidBrush(Color.FromArgb(255, 18, 10, 36))) g.FillEllipse(br, cx - R - 8, cy - R - 8, 2 * R + 16, 2 * R + 16);
    using (var br = new LinearGradientBrush(new RectangleF(cx - R - 8, cy - R - 8, 2 * R + 16, 2 * R + 16), Color.FromArgb(255, 255, 240, 180), Color.FromArgb(255, 140, 90, 20), 90f))
    using (var pen = new Pen(br, 11)) g.DrawEllipse(pen, cx - R, cy - R, 2 * R, 2 * R);
    using (var path = new GraphicsPath()) {
      path.AddEllipse(cx - R + 10, cy - R + 10, 2 * R - 20, 2 * R - 20);
      using (var pg = new PathGradientBrush(path)) {
        pg.CenterColor = Color.FromArgb(255, 190, 150, 255);
        pg.SurroundColors = new[] { Color.FromArgb(255, 40, 20, 110) };
        pg.CenterPoint = new PointF(cx - 12, cy - 16);
        g.FillPath(pg, path);
      }
    }
    // 8方向の星
    var star = new PointF[16];
    for (int i = 0; i < 16; i++) {
      double a = -Math.PI / 2 + i * Math.PI / 8;
      float r = (i % 2 == 0) ? (i % 4 == 0 ? 68 : 46) : 17;
      star[i] = new PointF(cx + (float)Math.Cos(a) * r, cy + (float)Math.Sin(a) * r);
    }
    using (var br = new LinearGradientBrush(new RectangleF(cx - 68, cy - 68, 136, 136), Color.White, Color.FromArgb(255, 255, 214, 110), 90f))
      g.FillPolygon(br, star);
    using (var pen = new Pen(Color.FromArgb(255, 60, 30, 100), 2.5f) { LineJoin = LineJoin.Round }) g.DrawPolygon(pen, star);
    using (var br = new SolidBrush(Color.FromArgb(255, 120, 70, 220))) g.FillEllipse(br, cx - 9, cy - 9, 18, 18);
    using (var br = new SolidBrush(Color.FromArgb(220, 255, 255, 255))) g.FillEllipse(br, cx - 5, cy - 6, 6, 6);
    // 上の小さな王冠状の飾り
    var gem = new PointF[] { new PointF(cx, cy - R - 38), new PointF(cx + 13, cy - R - 16), new PointF(cx, cy - R - 2), new PointF(cx - 13, cy - R - 16) };
    using (var br = new LinearGradientBrush(new RectangleF(cx - 13, cy - R - 38, 26, 36), Color.FromArgb(255, 255, 140, 120), Color.FromArgb(255, 150, 20, 40), 90f)) g.FillPolygon(br, gem);
    using (var pen = new Pen(Color.FromArgb(255, 255, 230, 160), 3) { LineJoin = LineJoin.Round }) g.DrawPolygon(pen, gem);
  }

  static void Divider(Graphics g, float cx, float y) {
    using (var pen = new Pen(Color.FromArgb(255, 235, 200, 120), 3))
    using (var shadow = new Pen(Color.FromArgb(200, 20, 10, 40), 7)) {
      g.DrawLine(shadow, cx - 330, y, cx - 100, y); g.DrawLine(shadow, cx + 100, y, cx + 330, y);
      g.DrawLine(pen, cx - 330, y, cx - 100, y); g.DrawLine(pen, cx + 100, y, cx + 330, y);
    }
    foreach (int s in new[] { -1, 1 }) {
      var d = new PointF[] { new PointF(cx + s * 340, y), new PointF(cx + s * 352, y - 9), new PointF(cx + s * 364, y), new PointF(cx + s * 352, y + 9) };
      using (var br = new SolidBrush(Color.FromArgb(255, 235, 200, 120))) g.FillPolygon(br, d);
    }
  }

  public static void Build(string outPath, string font) {
    int pw = W * SS, ph = H * SS;
    using (var big = new Bitmap(pw, ph, PixelFormat.Format32bppArgb)) {
      using (var g = Graphics.FromImage(big)) {
        g.SmoothingMode = SmoothingMode.AntiAlias;
        g.TextRenderingHint = TextRenderingHint.AntiAlias;
        g.InterpolationMode = InterpolationMode.HighQualityBicubic;
        g.ScaleTransform(SS, SS);
        g.Clear(Color.Transparent);

        float cx = W / 2f;
        Emblem(g, cx, 112);

        // DRAGON（炎の赤金）
        using (var p = TextPath("DRAGON", font, FontStyle.Bold, 190, 8, cx, 330)) {
          Glow(g, p, Color.FromArgb(255, 255, 90, 40), 5);
          FancyText(g, p, Color.FromArgb(255, 255, 244, 190), Color.FromArgb(255, 255, 150, 50), Color.FromArgb(255, 150, 22, 18), Color.FromArgb(255, 255, 214, 120), 5);
        }
        Divider(g, cx, 408);
        // AND
        using (var p = TextPath("AND", font, FontStyle.Bold, 54, 10, cx, 410)) {
          FancyText(g, p, Color.FromArgb(255, 255, 255, 255), Color.FromArgb(255, 230, 215, 170), Color.FromArgb(255, 160, 130, 70), Color.FromArgb(255, 255, 230, 160), 2);
        }
        // WIZARDS（紫銀）
        using (var p = TextPath("WIZARDS", font, FontStyle.Bold, 190, 8, cx, 560)) {
          Glow(g, p, Color.FromArgb(255, 120, 90, 255), 5);
          FancyText(g, p, Color.FromArgb(255, 255, 255, 255), Color.FromArgb(255, 190, 170, 255), Color.FromArgb(255, 70, 48, 170), Color.FromArgb(255, 220, 200, 255), 5);
        }
        // サブタイトル
        using (var p = TextPath("ドラゴン アンド ウィザーズ", "Yu Gothic", FontStyle.Bold, 46, 2, cx, 706)) {
          using (var pen = new Pen(Color.FromArgb(255, 20, 10, 40), 9) { LineJoin = LineJoin.Round }) g.DrawPath(pen, p);
          using (var br = new SolidBrush(Color.FromArgb(255, 246, 232, 190))) g.FillPath(br, p);
        }
      }
      using (var small = new Bitmap(W, H, PixelFormat.Format32bppArgb)) {
        using (var g = Graphics.FromImage(small)) {
          g.InterpolationMode = InterpolationMode.HighQualityBicubic;
          g.PixelOffsetMode = PixelOffsetMode.HighQuality;
          g.Clear(Color.Transparent);
          g.DrawImage(big, 0, 0, W, H);
        }
        small.Save(outPath, ImageFormat.Png);
      }
    }
  }
}
'@
[LogoBuilder]::Build($Out, $Font)
Write-Host "logo: $Out"
