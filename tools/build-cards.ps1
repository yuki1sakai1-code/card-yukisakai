# カード面ジェネレーター
#   テンプレート(images/card-template.jpg) + イラスト(images/art/*.jpg) + tools/cards.json の定義
#   から、完成したカード面画像 game/images/cards/<id>.jpg を作る。
#
# 使い方 (リポジトリ直下で):
#   powershell -ExecutionPolicy Bypass -File tools\build-cards.ps1            # 全カード生成
#   powershell -ExecutionPolicy Bypass -File tools\build-cards.ps1 -Only monster-griffon
#   powershell -ExecutionPolicy Bypass -File tools\build-cards.ps1 -PrepareArt  # dran/ から images/art/ を作り直す
#
# カードの名前・コスト・数値・効果文を変えたいときは tools/cards.json を編集して再実行する。
param(
  [string]$Only = '',
  [switch]$PrepareArt,
  [string]$Out = ''
)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$img  = Join-Path $root 'game\images'
$artDir = Join-Path $img 'art'
$cardDir = if ($Out) { $Out } else { Join-Path $img 'cards' }
$template = Join-Path $img 'card-template.jpg'
$spec = Get-Content (Join-Path $PSScriptRoot 'cards.json') -Raw -Encoding UTF8 | ConvertFrom-Json

Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @'
using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Drawing.Text;
using System.Collections.Generic;
using System.Runtime.InteropServices;

public static class CardBuilder {
  // テンプレート(1728x2432)上のイラスト窓（内側の暗い縁を残すため少し内側）
  const int WX = 74, WY = 294, WW = 1576, WH = 1308;
  const int OUT_W = 864, OUT_H = 1216;

  public static Bitmap Load(string p) {
    using (var i = new Bitmap(p)) {
      var b = new Bitmap(i.Width, i.Height, PixelFormat.Format32bppArgb);
      using (var g = Graphics.FromImage(b)) { g.DrawImage(i, 0, 0, i.Width, i.Height); }
      return b;
    }
  }

  static Bitmap Scaled(Bitmap src, int w, int h) {
    var b = new Bitmap(w, h, PixelFormat.Format32bppArgb);
    using (var g = Graphics.FromImage(b)) {
      g.InterpolationMode = InterpolationMode.HighQualityBicubic;
      g.PixelOffsetMode = PixelOffsetMode.HighQuality;
      g.DrawImage(src, 0, 0, w, h);
    }
    return b;
  }

  // 絵の上端/下端の行を横方向に平均して縦に引き延ばした「余白埋め」
  static void FillGap(Graphics g, Bitmap sb, bool top, int destY, int destH, int ox) {
    int rows = 24;
    int sy = top ? 0 : sb.Height - rows;
    using (var strip = new Bitmap(sb.Width, rows, PixelFormat.Format32bppArgb)) {
      using (var gs = Graphics.FromImage(strip)) { gs.DrawImage(sb, new Rectangle(0, 0, sb.Width, rows), new Rectangle(0, sy, sb.Width, rows), GraphicsUnit.Pixel); }
      using (var tiny = Scaled(strip, 4, 1)) {
        g.InterpolationMode = InterpolationMode.HighQualityBicubic;
        g.PixelOffsetMode = PixelOffsetMode.Half;
        // 1行を縦に引き延ばして描く
        g.DrawImage(tiny, new Rectangle(ox, destY, sb.Width, destH), new Rectangle(0, 0, 4, 1), GraphicsUnit.Pixel);
      }
    }
  }

  static Bitmap BuildArtLayer(Bitmap art, double zoom) {
    double minS = (double)WW / art.Width;
    double s = Math.Max(zoom, minS);
    int bw = (int)Math.Round(art.Width * s), bh = (int)Math.Round(art.Height * s);
    int ox = (WW - bw) / 2, oy = (WH - bh) / 2;
    var layer = new Bitmap(WW, WH, PixelFormat.Format32bppArgb);
    using (var sb = Scaled(art, bw, bh))
    using (var g = Graphics.FromImage(layer)) {
      g.Clear(Color.FromArgb(255, 236, 226, 200));
      int fade = 46;
      if (oy > 0) {
        FillGap(g, sb, true, 0, oy + fade, ox);
        FillGap(g, sb, false, oy + bh - fade, WH - (oy + bh) + fade, ox);
      }
      // 絵本体（上下に余白があるときだけ端を羽根状にフェードして埋め色と馴染ませる）
      using (var band = new Bitmap(WW, WH, PixelFormat.Format32bppArgb)) {
        using (var gb = Graphics.FromImage(band)) { gb.Clear(Color.Transparent); gb.DrawImage(sb, ox, oy, bw, bh); }
        if (oy > 0) {
          var bd = band.LockBits(new Rectangle(0, 0, WW, WH), ImageLockMode.ReadWrite, PixelFormat.Format32bppArgb);
          byte[] px = new byte[bd.Stride * WH];
          Marshal.Copy(bd.Scan0, px, 0, px.Length);
          for (int y = 0; y < WH; y++) {
            int dTop = y - oy, dBot = (oy + bh - 1) - y;
            double a = 1.0;
            if (dTop < fade) a = Math.Min(a, Math.Max(0.0, dTop / (double)fade));
            if (dBot < fade) a = Math.Min(a, Math.Max(0.0, dBot / (double)fade));
            if (a >= 1.0) continue;
            for (int x = 0; x < WW; x++) { int i = y * bd.Stride + x * 4 + 3; px[i] = (byte)(px[i] * a); }
          }
          Marshal.Copy(px, 0, bd.Scan0, px.Length);
          band.UnlockBits(bd);
        }
        g.CompositingMode = CompositingMode.SourceOver;
        g.DrawImage(band, 0, 0);
      }
    }
    // 縁をうっすら暗くしてフレームに馴染ませる
    var ld = layer.LockBits(new Rectangle(0, 0, WW, WH), ImageLockMode.ReadWrite, PixelFormat.Format32bppArgb);
    byte[] lp = new byte[ld.Stride * WH];
    Marshal.Copy(ld.Scan0, lp, 0, lp.Length);
    int vg = 70;
    for (int y = 0; y < WH; y++) {
      for (int x = 0; x < WW; x++) {
        int d = Math.Min(Math.Min(x, y), Math.Min(WW - 1 - x, WH - 1 - y));
        if (d >= vg) continue;
        double t = 1.0 - d / (double)vg;
        double k = 1.0 - 0.45 * t * t;
        int i = y * ld.Stride + x * 4;
        lp[i] = (byte)(lp[i] * k); lp[i + 1] = (byte)(lp[i + 1] * k); lp[i + 2] = (byte)(lp[i + 2] * k);
      }
    }
    Marshal.Copy(lp, 0, ld.Scan0, lp.Length);
    layer.UnlockBits(ld);
    return layer;
  }

  static GraphicsPath RoundRect(int x, int y, int w, int h, int r) {
    var p = new GraphicsPath();
    p.AddArc(x, y, 2 * r, 2 * r, 180, 90);
    p.AddArc(x + w - 2 * r, y, 2 * r, 2 * r, 270, 90);
    p.AddArc(x + w - 2 * r, y + h - 2 * r, 2 * r, 2 * r, 0, 90);
    p.AddArc(x, y + h - 2 * r, 2 * r, 2 * r, 90, 90);
    p.CloseFigure();
    return p;
  }

  static void CopyRegion(Bitmap dst, Bitmap src, Rectangle dr, Rectangle sr, bool flipX) {
    using (var g = Graphics.FromImage(dst)) {
      g.InterpolationMode = InterpolationMode.HighQualityBicubic;
      g.PixelOffsetMode = PixelOffsetMode.Half;
      g.CompositingMode = CompositingMode.SourceCopy;
      if (flipX) {
        var pts = new Point[] { new Point(dr.Right, dr.Top), new Point(dr.Left, dr.Top), new Point(dr.Right, dr.Bottom) };
        g.DrawImage(src, pts, sr, GraphicsUnit.Pixel);
      } else {
        g.DrawImage(src, dr, sr, GraphicsUnit.Pixel);
      }
    }
  }

  // モンスター以外のカードは右下の2つの宝石（バトル・ブロック）を使わないので、
  // 下の黒いバーを右端まで伸ばして宝石の枠を消す
  static void HideGems(Bitmap card, Bitmap orig) {
    const int BX0 = 836, BX1 = 1672;            // バーを伸ばす範囲（元のバー右端の斜めの縁より左から）
    const int W = 1728, H = 2432;
    const int TOP0 = 2130, BARY0 = 2158, BARY1 = 2318; // 上の帯 / バー / 下の帯
    int span = BX1 - BX0;
    // 上下の帯：バーの左側の背景を、継ぎ目 BX0 を軸に左右反転して右側へ敷く（継ぎ目が出ない）
    int[][] bands = new int[][] { new int[] { TOP0, BARY0 - TOP0 }, new int[] { BARY1, H - BARY1 } };
    foreach (var bd in bands) {
      CopyRegion(card, orig, new Rectangle(BX0, bd[0], span, bd[1]), new Rectangle(BX0 - span > 0 ? BX0 - span : 0, bd[0], Math.Min(span, BX0), bd[1]), true);
      CopyRegion(card, orig, new Rectangle(BX1, bd[0], W - BX1, bd[1]), new Rectangle(0, bd[0], W - BX1, bd[1]), false);
    }
    // バー本体：中央の細い帯を横に引き延ばす
    CopyRegion(card, orig, new Rectangle(BX0, BARY0, span - 40, BARY1 - BARY0), new Rectangle(560, BARY0, 40, BARY1 - BARY0), false);
    // 右端の縁：左端の縁を反転して付ける
    CopyRegion(card, orig, new Rectangle(BX1 - 40, BARY0, 40, BARY1 - BARY0), new Rectangle(46, BARY0, 40, BARY1 - BARY0), true);
    // バーの右側の余白：左端の余白を反転して付ける
    CopyRegion(card, orig, new Rectangle(BX1, BARY0, W - BX1, BARY1 - BARY0), new Rectangle(0, BARY0, 46, BARY1 - BARY0), true);
  }

  // 左上の宝珠（コスト円）が窓に食い込んでいるので、絵の上に元テンプレートの宝珠を戻す
  static void RestoreGem(Bitmap dst, Bitmap orig) {
    int x0 = 0, y0 = 240, x1 = 560, y1 = 560;
    var rect = new Rectangle(x0, y0, x1 - x0, y1 - y0);
    var dd = dst.LockBits(rect, ImageLockMode.ReadWrite, PixelFormat.Format32bppArgb);
    var od = orig.LockBits(rect, ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
    byte[] d = new byte[dd.Stride * rect.Height];
    byte[] o = new byte[od.Stride * rect.Height];
    Marshal.Copy(dd.Scan0, d, 0, d.Length);
    Marshal.Copy(od.Scan0, o, 0, o.Length);
    double cx = 200, cy = 235;
    for (int y = 0; y < rect.Height; y++) {
      for (int x = 0; x < rect.Width; x++) {
        int px = x0 + x, py = y0 + y;
        int i = y * dd.Stride + x * 4;
        double dist = Math.Sqrt((px - cx) * (px - cx) + (py - cy) * (py - cy));
        double a;
        if (dist <= 148) a = 1.0;
        else if (dist > 300) a = 0.0;
        else {
          double B = o[i], G = o[i + 1], R = o[i + 2];
          double lum = 0.3 * R + 0.59 * G + 0.11 * B;
          double l = Math.Min(1.0, Math.Max(0.0, (lum - 70) / 30.0));
          double m = Math.Min(1.0, Math.Max(0.0, (R - B + 25) / 35.0));
          a = l * m;
          if (dist > 270) a *= Math.Max(0.0, (300 - dist) / 30.0);
        }
        if (a <= 0) continue;
        for (int c = 0; c < 3; c++) d[i + c] = (byte)(d[i + c] * (1 - a) + o[i + c] * a);
      }
    }
    Marshal.Copy(d, 0, dd.Scan0, d.Length);
    dst.UnlockBits(dd); orig.UnlockBits(od);
  }

  static Font Fit(string text, string family, FontStyle style, float start, float maxW, float minSize) {
    float s = start;
    using (var bmp = new Bitmap(4, 4)) using (var g = Graphics.FromImage(bmp)) {
      while (s > minSize) {
        using (var f = new Font(family, s, style, GraphicsUnit.Pixel)) {
          var sz = g.MeasureString(text, f, 100000, StringFormat.GenericTypographic);
          if (sz.Width <= maxW) break;
        }
        s -= 2;
      }
    }
    return new Font(family, s, style, GraphicsUnit.Pixel);
  }

  static void OutlinedText(Graphics g, string text, Font f, float cx, float cy, Brush fill, Color outline, float ow, bool shadow) {
    var sf = new StringFormat(StringFormat.GenericTypographic);
    sf.Alignment = StringAlignment.Center; sf.LineAlignment = StringAlignment.Center;
    using (var path = new GraphicsPath()) {
      path.AddString(text, f.FontFamily, (int)f.Style, f.Size, new PointF(cx, cy), sf);
      if (shadow) {
        using (var m = new Matrix()) {
          m.Translate(3, 4);
          using (var sp = (GraphicsPath)path.Clone()) {
            sp.Transform(m);
            using (var sb = new SolidBrush(Color.FromArgb(150, 0, 0, 0))) g.FillPath(sb, sp);
          }
        }
      }
      if (ow > 0) using (var pen = new Pen(outline, ow) { LineJoin = LineJoin.Round }) g.DrawPath(pen, path);
      g.FillPath(fill, path);
    }
  }

  static List<string> Wrap(Graphics g, string text, Font f, float maxW) {
    var lines = new List<string>();
    string cur = "";
    foreach (char ch in text) {
      string t = cur + ch;
      var sz = g.MeasureString(t, f, 100000, StringFormat.GenericTypographic);
      if (sz.Width > maxW && cur.Length > 0) { lines.Add(cur); cur = ch.ToString(); }
      else cur = t;
    }
    if (cur.Length > 0) lines.Add(cur);
    return lines;
  }

  static void DrawBody(Graphics g, string[] body, Font fontProto, float x0, float y0, float w, float h) {
    float size = 74;
    List<string> lines = null; float lh = 0;
    string fam = fontProto.FontFamily.Name;
    while (size >= 40) {
      using (var f = new Font(fam, size, FontStyle.Bold, GraphicsUnit.Pixel)) {
        lines = new List<string>();
        foreach (var para in body) lines.AddRange(Wrap(g, para, f, w));
        lh = size * 1.38f;
        if (lines.Count * lh <= h) break;
      }
      size -= 2;
    }
    float total = lines.Count * lh;
    float y = y0 + (h - total) / 2 + lh / 2;
    using (var f = new Font(fam, size, FontStyle.Bold, GraphicsUnit.Pixel))
    using (var fill = new SolidBrush(Color.FromArgb(244, 236, 214))) {
      foreach (var ln in lines) {
        OutlinedText(g, ln, f, x0 + w / 2, y, fill, Color.FromArgb(200, 10, 6, 14), 5, true);
        y += lh;
      }
    }
  }

  public static void Build(string templatePath, string artPath, string outPath, string type, string name,
                           string footer, string cost, string run, string guard, string[] body, double zoom) {
    using (var orig = Load(templatePath))
    using (var art = Load(artPath))
    using (var card = Load(templatePath)) {
      using (var layer = BuildArtLayer(art, zoom))
      using (var g = Graphics.FromImage(card)) {
        g.InterpolationMode = InterpolationMode.HighQualityBicubic;
        using (var clip = RoundRect(WX, WY, WW, WH, 18)) { g.SetClip(clip); g.DrawImage(layer, WX, WY, WW, WH); g.ResetClip(); }
      }
      RestoreGem(card, orig);
      bool hasGems = !string.IsNullOrEmpty(run);
      if (!hasGems) HideGems(card, orig);

      using (var g = Graphics.FromImage(card)) {
        g.SmoothingMode = SmoothingMode.AntiAlias;
        g.TextRenderingHint = TextRenderingHint.AntiAlias;
        g.InterpolationMode = InterpolationMode.HighQualityBicubic;

        // 名前（上の金色プレート）
        using (var f = Fit(name, "Yu Mincho", FontStyle.Bold, 118, 880, 50))
        using (var br = new SolidBrush(Color.FromArgb(34, 20, 8)))
          OutlinedText(g, name, f, 905, 188, br, Color.FromArgb(150, 255, 238, 170), 3, false);

        // コスト（左上の宝珠）
        if (!string.IsNullOrEmpty(cost)) {
          using (var f = new Font("Georgia", 150, FontStyle.Bold, GraphicsUnit.Pixel))
          using (var br = new SolidBrush(Color.White))
            OutlinedText(g, cost, f, 200, 238, br, Color.FromArgb(255, 60, 20, 100), 9, true);
        }

        // バトル・ブロック（右下の2つの宝石）
        if (!string.IsNullOrEmpty(run)) {
          using (var lf = new Font("Yu Gothic", 38, FontStyle.Bold, GraphicsUnit.Pixel))
          using (var nf = new Font("Georgia", 104, FontStyle.Bold, GraphicsUnit.Pixel))
          using (var br = new SolidBrush(Color.White)) {
            OutlinedText(g, "バトル", lf, 1115, 2194, br, Color.FromArgb(255, 50, 10, 90), 6, true);
            OutlinedText(g, run, nf, 1115, 2262, br, Color.FromArgb(255, 50, 10, 90), 9, true);
            OutlinedText(g, "ブロック", lf, 1470, 2194, br, Color.FromArgb(255, 10, 30, 90), 6, true);
            OutlinedText(g, guard, nf, 1470, 2262, br, Color.FromArgb(255, 10, 30, 90), 9, true);
          }
        }

        // 下のバー（種別・英名）
        using (var f = Fit(footer, "Yu Gothic", FontStyle.Bold, 72, 560, 36))
        using (var br = new SolidBrush(Color.FromArgb(240, 222, 160)))
          OutlinedText(g, footer, f, hasGems ? 590 : 864, 2232, br, Color.FromArgb(200, 0, 0, 0), 4, false);

        // 本文（暗いテキストボックス）
        using (var fp = new Font("Yu Gothic", 60, FontStyle.Bold, GraphicsUnit.Pixel))
          DrawBody(g, body, fp, 170, 1690, 1390, 360);
      }

      using (var small = Scaled(card, OUT_W, OUT_H)) {
        var enc = Array.Find(ImageCodecInfo.GetImageEncoders(), e => e.MimeType == "image/jpeg");
        var ep = new EncoderParameters(1);
        ep.Param[0] = new EncoderParameter(System.Drawing.Imaging.Encoder.Quality, 90L);
        small.Save(outPath, enc, ep);
      }
    }
  }

  // イラストを最大幅 maxW のJPEGに再保存する
  public static void SaveArt(string src, string dst, int maxW, long quality) { SaveArtCrop(src, dst, maxW, quality, 0, 0, 0, 0); }

  // 元絵の一部（x,y,w,h）だけを切り抜いて保存する。w==0 なら全体
  public static void SaveArtCrop(string src, string dst, int maxW, long quality, int cx, int cy, int cw, int ch) {
    using (var full = Load(src))
    using (var a = (cw > 0 ? full.Clone(new Rectangle(cx, cy, cw, ch), PixelFormat.Format32bppArgb) : (Bitmap)full.Clone())) {
      int w = Math.Min(maxW, a.Width), h = (int)Math.Round(a.Height * (double)w / a.Width);
      using (var s = Scaled(a, w, h)) {
        var enc = Array.Find(ImageCodecInfo.GetImageEncoders(), e => e.MimeType == "image/jpeg");
        var ep = new EncoderParameters(1);
        ep.Param[0] = new EncoderParameter(System.Drawing.Imaging.Encoder.Quality, quality);
        s.Save(dst, enc, ep);
      }
    }
  }
}
'@

New-Item -ItemType Directory -Force $artDir, $cardDir | Out-Null

if ($PrepareArt) {
  $dran = Join-Path $root 'dran'
  foreach ($a in $spec.art) {
    $src = Join-Path $dran $a.src
    $dst = Join-Path $artDir ($a.slug + '.jpg')
    if ($a.PSObject.Properties.Name -contains 'crop') {
      $cr = $a.crop
      [CardBuilder]::SaveArtCrop($src, $dst, 1376, 88, [int]$cr[0], [int]$cr[1], [int]$cr[2], [int]$cr[3])
    } else {
      [CardBuilder]::SaveArt($src, $dst, 1376, 88)
    }
    Write-Host "art: $($a.slug)"
  }
}

foreach ($c in $spec.cards) {
  if ($Only -and $c.id -ne $Only) { continue }
  $artPath = Join-Path $artDir ($c.art + '.jpg')
  $outPath = Join-Path $cardDir ($c.id + '.jpg')
  $zoom = 1.30
  if ($c.PSObject.Properties.Name -contains 'zoom') { $zoom = [double]$c.zoom }
  $cost = ''; $run = ''; $guard = ''
  if ($c.PSObject.Properties.Name -contains 'cost') { $cost = [string]$c.cost }
  if ($c.PSObject.Properties.Name -contains 'run') { $run = [string]$c.run }
  if ($c.PSObject.Properties.Name -contains 'guard') { $guard = [string]$c.guard }
  [CardBuilder]::Build($template, $artPath, $outPath, $c.type, $c.name, $c.footer, $cost, $run, $guard, [string[]]$c.body, $zoom)
  Write-Host "card: $($c.id)"
}
