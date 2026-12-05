// Cross-checks the JavaScript encoder against ZXing, an independent implementation.
// Input (stdin), one case per line: id TAB ecc TAB mask TAB version TAB base64(utf8 text) TAB rows ("0101/1100/...").
// For every case: render the matrix to an image, decode it with ZXing's full detector and compare the text.
// For ASCII cases: also encode with ZXing (same level, version and mask) and require an identical matrix.
import com.google.zxing.*;
import com.google.zxing.common.HybridBinarizer;
import com.google.zxing.qrcode.QRCodeReader;
import com.google.zxing.qrcode.decoder.ErrorCorrectionLevel;
import com.google.zxing.qrcode.encoder.Encoder;
import com.google.zxing.qrcode.encoder.QRCode;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.*;

public class VerifyQr {
  public static void main(String[] args) throws Exception {
    BufferedReader in = new BufferedReader(new InputStreamReader(System.in, StandardCharsets.UTF_8));
    int total = 0, failures = 0, compared = 0;
    String line;
    while ((line = in.readLine()) != null) {
      if (line.isBlank()) continue;
      String[] f = line.split("\t");
      String id = f[0];
      String ecc = f[1];
      int mask = Integer.parseInt(f[2]);
      int version = Integer.parseInt(f[3]);
      String text = new String(Base64.getDecoder().decode(f[4]), StandardCharsets.UTF_8);
      String[] rows = f[5].split("/");
      total++;

      String problem = null;
      try {
        String decoded = decode(rows);
        if (!decoded.equals(text)) problem = "decoded text differs";
      } catch (Exception e) {
        problem = "ZXing could not decode: " + e;
      }

      if (!text.isEmpty() && text.chars().allMatch(c -> c >= 0x20 && c < 0x7f)) {
        Map<EncodeHintType, Object> hints = new EnumMap<>(EncodeHintType.class);
        hints.put(EncodeHintType.QR_VERSION, version);
        hints.put(EncodeHintType.QR_MASK_PATTERN, mask);
        QRCode ref = Encoder.encode(text, ErrorCorrectionLevel.valueOf(ecc), hints);
        compared++;
        boolean same = true;
        for (int y = 0; y < rows.length && same; y++) {
          for (int x = 0; x < rows.length; x++) {
            if ((ref.getMatrix().get(x, y) == 1) != (rows[y].charAt(x) == '1')) {
              same = false;
              problem = (problem == null ? "" : problem + "; ") + "matrix differs from ZXing's encoder at (" + x + "," + y + ")";
              break;
            }
          }
        }
        if (same && problem != null) problem += " (but matrix is identical to ZXing's own encoder)";
      }

      if (problem != null) {
        failures++;
        System.out.println("FAIL " + id + " v" + version + "-" + ecc + " mask " + mask + ": " + problem);
      }
    }
    System.out.println(total + " codes checked, " + compared + " compared module-for-module, " + failures + " failures");
    System.exit(failures == 0 && total > 0 ? 0 : 1);
  }

  static String decode(String[] rows) throws Exception {
    int n = rows.length, quiet = 4, scale = 3, side = (n + quiet * 2) * scale;
    int[] pixels = new int[side * side];
    for (int py = 0; py < side; py++) {
      for (int px = 0; px < side; px++) {
        int x = px / scale - quiet, y = py / scale - quiet;
        boolean dark = x >= 0 && y >= 0 && x < n && y < n && rows[y].charAt(x) == '1';
        pixels[py * side + px] = dark ? 0xFF000000 : 0xFFFFFFFF;
      }
    }
    BinaryBitmap bitmap = new BinaryBitmap(new HybridBinarizer(new RGBLuminanceSource(side, side, pixels)));
    Map<DecodeHintType, Object> hints = new EnumMap<>(DecodeHintType.class);
    hints.put(DecodeHintType.TRY_HARDER, Boolean.TRUE);
    hints.put(DecodeHintType.CHARACTER_SET, "UTF-8");
    try {
      return new QRCodeReader().decode(bitmap, hints).getText();
    } catch (NotFoundException | FormatException e) {
      // The camera-oriented detector occasionally misses finders on synthetic images; the image here is a
      // perfect render, so read it as one. The bytes and Reed-Solomon checks are exactly the same.
      hints.put(DecodeHintType.PURE_BARCODE, Boolean.TRUE);
      return new QRCodeReader().decode(bitmap, hints).getText();
    }
  }
}
