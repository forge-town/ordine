import { createContext, useContext, type ReactNode } from "react";
import type { RemoteWorkspaceBinding } from "@repo/schemas";

/**
 * 平台能力注入点。
 *
 * `@repo/views` 内部不得直接引用任何客户端特有 API（浏览器 DOM、Tauri、Electron 等）。
 * 凡是客户端特有的行为（文件下载、原生对话框、系统通知等）都通过该 Context 注入，
 * 由各应用（apps/app = Web，apps/desktop-app = Desktop）提供各自的实现。
 */
export interface PlatformCapabilities {
  /** 将二进制内容保存到本地。Web 端走浏览器下载，Desktop 端可走原生保存对话框。 */
  downloadBlob: (blob: Blob, filename: string) => void;
  /** 将一段路径/文本复制到当前客户端剪贴板。 */
  copyText: (text: string) => Promise<void>;
  /** 使用客户端默认程序打开路径；Web 端对不支持的本地路径可拒绝。 */
  openPath?: (path: string) => Promise<void>;
  /** 客户端形态：desktop 为本地+远程混合桌面端；web-cloud 为纯浏览器远程工作台。 */
  clientSurface?: "desktop" | "web-cloud";
  /** 是否存在可用的本机 Ordine 服务端（桌面端为 true，本地开发浏览器自动发现时也为 true）。 */
  hasLocalServer?: boolean;
  /** 纯浏览器远程工作台下断开当前节点并返回服务器选择/连接页的回调。 */
  disconnectRemoteWorkspace?: () => void;
  /** 当前客户端的 Ordine REST API 根地址（不含末尾斜杠）；切换到远程工作区时指向远程代理。 */
  apiBaseUrl: string;
  /** 本机 Ordine REST API 根地址（不受远程工作区切换影响，用于管理本地 API 密钥与远程工作区绑定）。 */
  localApiBaseUrl?: string;
  /** 当前激活的远程工作区绑定；为 null 或 undefined 表示当前处于本地工作区。 */
  activeRemoteWorkspace?: RemoteWorkspaceBinding | null;
  localUsername?: () => Promise<string | null>;
  /** 发起平台感知的请求。Desktop 实现会为 sidecar 请求附加认证头。 */
  request: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;
}

const PlatformContext = createContext<PlatformCapabilities | null>(null);

interface PlatformProviderProps {
  value: PlatformCapabilities;
  children: ReactNode;
}

export const PlatformProvider = ({ value, children }: PlatformProviderProps) => {
  return <PlatformContext.Provider value={value}>{children}</PlatformContext.Provider>;
};

/** 读取注入的平台能力。必须在 {@link PlatformProvider} 内部使用。 */
export const usePlatform = (): PlatformCapabilities => {
  const ctx = useContext(PlatformContext);
  if (!ctx) {
    throw new Error("usePlatform 必须在 PlatformProvider 内部使用");
  }

  return ctx;
};

/**
 * Read platform capabilities when a view can also render in an isolated
 * preview/test tree. Run-backed activity surfaces still require a provider;
 * callers can keep their local fallback when no platform is available.
 */
export const useOptionalPlatform = (): PlatformCapabilities | null => useContext(PlatformContext);
