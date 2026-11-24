/**
 * Plain-language causes for failures that are not already a ProviderError or AppError.
 * Only fixed reason text and an error code reach the task; the raw `name: message` stays in
 * the platform-admin execution log, because it can contain local paths or upstream text.
 */
export interface LocalFailure {
  reason: string;
  code: string;
}

const codePattern = /^[A-Z][A-Z0-9_]{1,40}$/;

export function classifyLocalFailure(error: unknown): LocalFailure {
  const raw = (error as { code?: unknown } | null)?.code;
  const code = typeof raw === 'string' && codePattern.test(raw) ? raw : '';
  const name = error instanceof Error ? error.name : '';
  const message = error instanceof Error ? error.message : '';
  if (
    /^SQLITE_(BUSY|LOCKED)/.test(code) ||
    /database is locked|database table is locked/i.test(message)
  )
    return { reason: '数据库正忙，可能有多个任务执行器同时运行', code: code || 'SQLITE_BUSY' };
  if (code === 'SQLITE_FULL' || code === 'ENOSPC') return { reason: '磁盘空间不足', code };
  if (code.startsWith('SQLITE_')) return { reason: '数据库写入失败', code };
  if (code === 'EACCES' || code === 'EPERM' || code === 'EROFS')
    return { reason: '存储目录没有写入权限', code };
  if (code === 'ENOENT') return { reason: '存储文件或目录不存在', code };
  if (code === 'EMFILE' || code === 'ENFILE') return { reason: '同时打开的文件过多', code };
  if (['ECONNRESET', 'ETIMEDOUT', 'ECONNREFUSED', 'EAI_AGAIN', 'ENOTFOUND', 'EPIPE'].includes(code))
    return { reason: '网络连接中断', code };
  if (/unsupported image format|input buffer|vips|pngload|jpegload|webpload|corrupt/i.test(message))
    return { reason: '图片无法解码或格式不受支持', code: code || 'IMAGE_DECODE' };
  if (/ffprobe|ffmpeg|moov atom|invalid data found/i.test(message))
    return { reason: '视频无法解析', code: code || 'VIDEO_DECODE' };
  if (name === 'AbortError' || name === 'TimeoutError')
    return { reason: '本机处理超时', code: code || 'LOCAL_TIMEOUT' };
  if (name === 'ZodError' || name === 'SyntaxError')
    return { reason: '数据格式不符合预期', code: code || 'DATA_FORMAT' };
  return { reason: '未归类的本机异常', code: code || 'LOCAL_UNCLASSIFIED' };
}

/** Raw detail for the execution log only. */
export function localFailureDetail(error: unknown): string {
  return error instanceof Error ? `${error.name}: ${error.message}` : String(error);
}

/** Failures that are worth repeating in place: the same bytes, a busy database or a short
 * filesystem/network hiccup. Decoding and data-format problems will not change on retry. */
export function isTransientLocalFailure(error: unknown): boolean {
  const { code } = classifyLocalFailure(error);
  return (
    /^SQLITE_(BUSY|LOCKED)/.test(code) ||
    ['EMFILE', 'ENFILE', 'ECONNRESET', 'ETIMEDOUT', 'EAI_AGAIN', 'EPIPE', 'LOCAL_TIMEOUT'].includes(
      code,
    )
  );
}
