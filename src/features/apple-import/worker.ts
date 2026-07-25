/**
 * Apple ヘルスケア書き出しファイル（export.zip / export.xml）の解析ワーカー。
 * 生データはこのワーカー内（ブラウザ内）だけで処理され、サーバーには送られない。
 */
import { Unzip, UnzipInflate } from "fflate";
import {
  DailyAggregator,
  RecordTagScanner,
  parseRecordTag,
  type DailyMetricRow,
} from "@/lib/health/apple";

export type AppleWorkerRequest = { file: File };

export type AppleWorkerResponse =
  | {
      type: "progress";
      bytesRead: number;
      totalBytes: number;
      recordCount: number;
    }
  | {
      type: "done";
      rows: DailyMetricRow[];
      recordCount: number;
      skippedCount: number;
    }
  | { type: "error"; message: string };

const ctx = self as unknown as {
  postMessage: (msg: AppleWorkerResponse) => void;
  onmessage: ((e: MessageEvent<AppleWorkerRequest>) => void) | null;
};

ctx.onmessage = async (event) => {
  const { file } = event.data;
  try {
    const aggregator = new DailyAggregator();
    const scanner = new RecordTagScanner();
    let bytesRead = 0;
    let lastReported = 0;
    let streamError: string | null = null;

    const handleText = (text: string) => {
      scanner.push(text, (tag) => {
        const rec = parseRecordTag(tag);
        if (rec) aggregator.add(rec);
      });
    };

    const reportProgress = () => {
      if (bytesRead - lastReported < 2_000_000) return;
      lastReported = bytesRead;
      ctx.postMessage({
        type: "progress",
        bytesRead,
        totalBytes: file.size,
        recordCount: aggregator.recordCount,
      });
    };

    const isZip =
      file.name.toLowerCase().endsWith(".zip") ||
      file.type === "application/zip" ||
      file.type === "application/x-zip-compressed";

    const reader = file.stream().getReader();

    if (isZip) {
      const xmlDecoder = new TextDecoder();
      let foundExportXml = false;
      const unzip = new Unzip((entry) => {
        if (
          entry.name.endsWith("export.xml") &&
          !entry.name.includes("cda")
        ) {
          foundExportXml = true;
          entry.ondata = (err, data, final) => {
            if (err) {
              streamError = `ZIPの展開に失敗しました: ${err.message}`;
              return;
            }
            handleText(xmlDecoder.decode(data, { stream: !final }));
          };
          entry.start();
        }
      });
      unzip.register(UnzipInflate);

      for (;;) {
        const { done, value } = await reader.read();
        if (streamError) break;
        if (done) {
          unzip.push(new Uint8Array(0), true);
          break;
        }
        bytesRead += value.byteLength;
        unzip.push(value, false);
        reportProgress();
      }

      if (streamError) {
        ctx.postMessage({ type: "error", message: streamError });
        return;
      }
      if (!foundExportXml) {
        ctx.postMessage({
          type: "error",
          message:
            "ZIP内に export.xml が見つかりませんでした。iPhoneのヘルスケアアプリから書き出した zip をそのまま選択してください。",
        });
        return;
      }
    } else {
      const decoder = new TextDecoder();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) {
          handleText(decoder.decode());
          break;
        }
        bytesRead += value.byteLength;
        handleText(decoder.decode(value, { stream: true }));
        reportProgress();
      }
    }

    const rows = aggregator.finalize();
    if (rows.length === 0) {
      ctx.postMessage({
        type: "error",
        message:
          "対応するヘルスデータが見つかりませんでした。ヘルスケアアプリの「すべてのヘルスケアデータを書き出す」で作成したファイルか確認してください。",
      });
      return;
    }
    ctx.postMessage({
      type: "done",
      rows,
      recordCount: aggregator.recordCount,
      skippedCount: aggregator.skippedCount,
    });
  } catch (e) {
    ctx.postMessage({
      type: "error",
      message:
        e instanceof Error
          ? `解析に失敗しました: ${e.message}`
          : "解析に失敗しました。ファイルを確認してもう一度お試しください。",
    });
  }
};
