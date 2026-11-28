import { message } from 'antdv-next';

import { createTmpMedia } from '#/api/media';

import { inWecomEnv } from './context';
import { wecomSendChatMessage } from './wecom';

/**
 * 「发送到会话」服务。
 *
 * 企微环境：wx.invoke('sendChatMessage') 把内容直接发进当前会话
 * （企微原生行为，消息出现在聊天记录中；window.wx 类型见 wecom.ts）。
 * 浏览器开发环境：无企微容器，降级为复制文本/链接到剪贴板。
 */

/** news 消息卡片默认封面（imgUrl 为官方必填项；需公网可访问） */
const DEFAULT_NEWS_IMG =
  'https://unpkg.com/@vbenjs/static-source@0.1.7/source/logo-v1.webp';

async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // 非 https 环境降级：临时文本域 + execCommand
    const textarea = document.createElement('textarea');
    textarea.value = text;
    document.body.append(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    textarea.remove();
    return ok;
  }
}

/** 复制降级提示（浏览器环境统一走这里） */
async function fallbackCopy(text: string, label: string): Promise<boolean> {
  const ok = await copyToClipboard(text);
  if (ok) {
    message.success(`${label}已复制到剪贴板（浏览器环境模拟发送）`);
  } else {
    message.error('复制失败，请手动复制');
  }
  return ok;
}

/** 发送文本到当前会话 */
export async function sendTextToChat(text: string): Promise<boolean> {
  const content = text.trim();
  if (!content) return false;
  // 企微环境且 js-sdk 已注册（agentConfig）时走官方发送，否则降级复制
  if (inWecomEnv() && window.ww) {
    try {
      await wecomSendChatMessage({ msgtype: 'text', text: { content } });
      message.success('已发送到当前会话');
      return true;
    } catch (error) {
      message.error(`发送失败：${(error as Error).message}`);
      return false;
    }
  }
  return fallbackCopy(content, '话术');
}

/**
 * 发送媒体（image/video/file）到当前会话：
 * 先按 URL 换取企微临时素材 media_id，再 sendChatMessage。
 * 注意官方参数键为 mediaid（无下划线），mediaId 须来自企微素材接口。
 */
export async function sendMediaToChat(params: {
  corpId?: string;
  filename?: string;
  mediaType: 'file' | 'image' | 'video';
  url: string;
}): Promise<boolean> {
  const { corpId, mediaType, url } = params;
  const filename = params.filename || '素材';
  if (!inWecomEnv() || !window.ww) {
    return fallbackCopy(url, filename);
  }
  if (!corpId) {
    message.error('缺少企业上下文，无法发送');
    return false;
  }
  const loading = message.loading({
    content: '正在换取企微素材…',
    duration: 0,
  });
  let mediaId: string;
  try {
    const res = await createTmpMedia({ corpId, filename, mediaType, url });
    mediaId = res.mediaId;
    if (!mediaId) {
      loading();
      message.error('未获取到 media_id');
      return false;
    }
  } catch {
    loading();
    message.error('素材上传企微失败');
    return false;
  }
  loading();
  try {
    await wecomSendChatMessage({
      msgtype: mediaType,
      [mediaType]: { mediaid: mediaId },
    });
    message.success('已发送到当前会话');
    return true;
  } catch (error) {
    message.error(`发送失败：${(error as Error).message}`);
    return false;
  }
}

/**
 * 发送链接卡片（news）到当前会话。
 * 官方要求 news 的 link/title/desc/imgUrl 均必填；无封面图时使用默认公网图。
 */
export async function sendNewsToChat(params: {
  desc?: string;
  imgUrl?: string;
  link: string;
  title: string;
}): Promise<boolean> {
  const { desc, link, title } = params;
  const imgUrl = params.imgUrl || DEFAULT_NEWS_IMG;
  if (inWecomEnv() && window.ww) {
    try {
      await wecomSendChatMessage({
        msgtype: 'news',
        news: { desc, imgUrl, link, title },
      });
      message.success('已发送到当前会话');
      return true;
    } catch (error) {
      message.error(`发送失败：${(error as Error).message}`);
      return false;
    }
  }
  return fallbackCopy(`${title} ${link}`, '链接');
}
