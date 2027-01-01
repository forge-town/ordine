import { err, ok, ResultAsync, type Result } from "neverthrow";
import { isSafeAgentAvatarDataUrl, MAX_AGENT_AVATAR_LENGTH } from "@repo/schemas";

const ALLOWED_IMAGE_MIME_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const AVATAR_CANVAS_SIZE = 128;

const loadImageElement = (src: string): ResultAsync<HTMLImageElement, string> =>
  ResultAsync.fromPromise(
    new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new globalThis.Image();
      image.addEventListener("load", () => resolve(image), { once: true });
      image.addEventListener(
        "error",
        () => reject(new Error("无法读取所选图片，请更换 PNG/JPG/WebP 图片。")),
        { once: true },
      );
      image.src = src;
    }),
    (cause) => (cause instanceof Error ? cause.message : "图片加载失败。"),
  );

const readFileAsDataUrl = (file: File): ResultAsync<string, string> =>
  ResultAsync.fromPromise(
    new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.addEventListener(
        "load",
        () => {
          if (typeof reader.result === "string") resolve(reader.result);
          else reject(new Error("无法读取图片文件内容。"));
        },
        { once: true },
      );
      reader.addEventListener("error", () => reject(new Error("读取图片文件失败。")), {
        once: true,
      });
      reader.readAsDataURL(file);
    }),
    (cause) => (cause instanceof Error ? cause.message : "读取图片文件失败。"),
  );

const encodeCanvasAvatar = (image: HTMLImageElement): Result<string, string> => {
  const canvas = document.createElement("canvas");
  canvas.width = AVATAR_CANVAS_SIZE;
  canvas.height = AVATAR_CANVAS_SIZE;
  const ctx = canvas.getContext("2d");
  if (!ctx) return err("当前环境不支持图片裁剪。");

  const side = Math.min(image.naturalWidth || image.width, image.naturalHeight || image.height);
  if (side <= 0) return err("图片尺寸无效。");

  const sx = Math.floor(((image.naturalWidth || image.width) - side) / 2);
  const sy = Math.floor(((image.naturalHeight || image.height) - side) / 2);
  ctx.drawImage(image, sx, sy, side, side, 0, 0, AVATAR_CANVAS_SIZE, AVATAR_CANVAS_SIZE);

  const candidates = [
    canvas.toDataURL("image/webp", 0.88),
    canvas.toDataURL("image/jpeg", 0.82),
    canvas.toDataURL("image/png"),
  ];

  for (const candidate of candidates) {
    if (candidate.length <= MAX_AGENT_AVATAR_LENGTH && isSafeAgentAvatarDataUrl(candidate)) {
      return ok(candidate);
    }
  }

  return err("压缩后图片仍超出大小限制，请选择更简洁的头像图片。");
};

export const processUploadedAgentAvatar = (file: File): ResultAsync<string, string> => {
  if (!ALLOWED_IMAGE_MIME_TYPES.has(file.type)) {
    return ResultAsync.fromSafePromise(Promise.resolve("")).andThen(() =>
      err("仅支持 PNG、JPG 或 WebP 格式图片。"),
    );
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return ResultAsync.fromSafePromise(Promise.resolve("")).andThen(() =>
      err("图片大小不能超过 5 MB。"),
    );
  }

  return readFileAsDataUrl(file)
    .andThen((rawDataUrl) => loadImageElement(rawDataUrl))
    .andThen((image) => encodeCanvasAvatar(image));
};
