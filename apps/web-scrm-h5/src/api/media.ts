import { requestClient } from '#/api/request';

/**
 * 企微临时素材（侧边栏「发送到会话」用）。
 * 后端按资源 URL 上传为企微临时素材，返回 media_id 供
 * wx.invoke('sendChatMessage') 使用。
 */
export function createTmpMedia(params: {
  corpId: string;
  filename?: string;
  mediaType: 'file' | 'image' | 'video';
  url: string;
}) {
  return requestClient.post<{ mediaId: string }>(
    '/scrm/media/tmp-media',
    params,
  );
}
