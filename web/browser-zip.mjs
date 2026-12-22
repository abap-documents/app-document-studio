import {gzipSync as gzip,gunzipSync as gunzip,inflateSync,deflateSync} from 'fflate';
import {Buffer} from 'buffer';
export const constants = {Z_SYNC_FLUSH:2};
export const gzipSync = bytes => Buffer.from(gzip(bytes));
export const gunzipSync = bytes => Buffer.from(gunzip(bytes));
export const inflateRawSync = bytes => Buffer.from(inflateSync(bytes));
export const deflateRawSync = bytes => Buffer.from(deflateSync(bytes));
