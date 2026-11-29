// Copyright 2019-2023 Tauri Programme within The Commons Conservancy
// SPDX-License-Identifier: Apache-2.0
// SPDX-License-Identifier: MIT

package com.plugin.fs

import android.annotation.SuppressLint
import android.app.Activity
import android.content.res.AssetManager.ACCESS_BUFFER
import android.net.Uri
import android.os.ParcelFileDescriptor
import app.tauri.annotation.Command
import app.tauri.annotation.InvokeArg
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSObject
import app.tauri.plugin.Plugin
import java.io.File
import java.io.FileOutputStream
import java.io.IOException
import java.io.InputStream
import java.io.OutputStream

@InvokeArg
class WriteTextFileArgs {
  val uri: String = ""
  val content: String = ""
}

@InvokeArg
class GetFileDescriptorArgs {
    lateinit var uri: String
    lateinit var mode: String
}

@TauriPlugin
class FsPlugin(private val activity: Activity): Plugin(activity) {
    companion object {
        // Explicit source discriminator for APK asset responses. The Rust side
        // must never infer the source from the offset (an offset of 0 does not
        // prove the bytes came from the cache).
        const val SOURCE_APK_ASSET = "apk-asset"
        const val SOURCE_APK_ASSET_CACHE = "apk-asset-cache"
    }

    @SuppressLint("Recycle")
    @Command
    fun getFileDescriptor(invoke: Invoke) {
        try {
            val args = invoke.parseArgs(GetFileDescriptorArgs::class.java)
            val res = if (args.uri.startsWith(app.tauri.TAURI_ASSETS_DIRECTORY_URI)) {
                assetFileDescriptor(args)
            } else {
                contentFileDescriptor(args)
            }
            invoke.resolve(res)
        } catch (e: Exception) {
            invoke.reject("getFileDescriptor failed: ${e.message}")
        }
    }

    // APK asset branch. Always returns fd + offset + size + source; a bare fd
    // without a range is never returned because the Rust side would otherwise
    // read the whole APK from position 0.
    @Throws(IOException::class)
    private fun assetFileDescriptor(args: GetFileDescriptorArgs): JSObject {
        if (args.mode != "r") {
            throw IOException("APK assets are read-only, requested mode: ${args.mode}")
        }
        val path = args.uri.substring(app.tauri.TAURI_ASSETS_DIRECTORY_URI.length)
        if (path.isEmpty() || path.startsWith("/") || path.split("/").any { it == ".." }) {
            throw IOException("invalid asset path")
        }
        val assetFd = try {
            activity.assets.openFd(path)
        } catch (e: IOException) {
            // openFd fails for compressed assets; materialize through the app
            // cache instead. A missing asset fails there with an explicit error.
            return assetFileDescriptorViaCache(path)
        }
        // Uncompressed asset: the descriptor covers the whole APK with the
        // asset at [startOffset, startOffset + length). Validate before
        // detaching so a failure still closes everything via assetFd.close().
        try {
            val pfd = assetFd.parcelFileDescriptor
                ?: throw IOException("null ParcelFileDescriptor for asset: $path")
            val offset = assetFd.startOffset
            val length = assetFd.length
            if (offset < 0 || length < 0) {
                throw IOException("invalid asset range for $path: offset=$offset length=$length")
            }
            val fd = pfd.detachFd()
            val res = JSObject()
            res.put("fd", fd)
            res.put("offset", offset)
            res.put("size", length)
            res.put("source", SOURCE_APK_ASSET)
            return res
        } finally {
            // Safe after detachFd: closing the AssetFileDescriptor no longer
            // closes the detached raw fd, whose ownership moved to Rust.
            try {
                assetFd.close()
            } catch (_: IOException) {
            }
        }
    }

    // Compressed asset branch. The copy is written to a temp file and renamed
    // over the cache entry atomically; a failure never leaves a partial cache
    // entry behind and the published file is opened read-only.
    @Throws(IOException::class)
    private fun assetFileDescriptorViaCache(path: String): JSObject {
        val cacheBase = File(activity.cacheDir, "_assets")
        val cacheFile = File(cacheBase, path)
        val basePath = cacheBase.canonicalPath
        if (!cacheFile.canonicalPath.startsWith(basePath + File.separator)) {
            throw IOException("asset path escapes the cache directory")
        }
        val parent = cacheFile.parentFile ?: throw IOException("invalid cache path for asset")
        if (!parent.exists() && !parent.mkdirs()) {
            throw IOException("cannot create asset cache directory")
        }
        val tmp = File.createTempFile("asset-", ".tmp", parent)
        try {
            copyAsset(path, tmp)
            // Same directory, so renameTo atomically publishes (or replaces)
            // the complete copy on the device filesystem.
            if (!tmp.renameTo(cacheFile)) {
                throw IOException("cannot publish cached asset")
            }
        } finally {
            // After a successful rename the temp path is gone and this is a
            // no-op; after a failure it removes the partial copy.
            tmp.delete()
        }
        val size = cacheFile.length()
        val fd = ParcelFileDescriptor.open(cacheFile, ParcelFileDescriptor.MODE_READ_ONLY).detachFd()
        val res = JSObject()
        res.put("fd", fd)
        res.put("offset", 0L)
        res.put("size", size)
        res.put("source", SOURCE_APK_ASSET_CACHE)
        return res
    }

    // Generic content:// branch. Keeps the existing fd-only contract; a null
    // descriptor is an explicit error instead of a null fd upstream.
    @Throws(IOException::class)
    private fun contentFileDescriptor(args: GetFileDescriptorArgs): JSObject {
        val afd = activity.contentResolver.openAssetFileDescriptor(
            Uri.parse(args.uri),
            args.mode
        ) ?: throw IOException("cannot open content URI: ${args.uri}")
        try {
            val pfd = afd.parcelFileDescriptor
                ?: throw IOException("null ParcelFileDescriptor for: ${args.uri}")
            val res = JSObject()
            res.put("fd", pfd.detachFd())
            return res
        } finally {
            try {
                afd.close()
            } catch (_: IOException) {
            }
        }
    }

    @Throws(IOException::class)
    private fun copy(input: InputStream, output: OutputStream) {
        val buf = ByteArray(1024)
        var len: Int
        while ((input.read(buf).also { len = it }) > 0) {
            output.write(buf, 0, len)
        }
    }

    @Throws(IOException::class)
    private fun copyAsset(assetPath: String, cacheFile: File) {
        val input = activity.assets.open(assetPath, ACCESS_BUFFER)
        input.use { i ->
            val output = FileOutputStream(cacheFile, false)
            output.use { o ->
                copy(i, o)
            }
        }
    }
}
