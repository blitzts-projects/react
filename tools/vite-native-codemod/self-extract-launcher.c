/*
 * Self-extracting cache launcher for BlitzTS native executables.
 *
 * Layout of the packed file:
 *   [ELF launcher] [compressed payload] [72-byte trailer]
 *
 * On first run the payload is decoded into
 *   $XDG_CACHE_HOME/blitzts-self-extract/<sha256>/app
 * (or $HOME/.cache/..., or /tmp/...), atomically renamed, and the process is
 * replaced via execv. Subsequent runs stat the cache and exec it directly.
 *
 * No link-time dependency on liblzma or zlib: the decoder is loaded at runtime
 * with dlopen. Compile with: cc -O2 -o launcher self-extract-launcher.c -ldl
 */
#define _GNU_SOURCE
#include <dlfcn.h>
#include <errno.h>
#include <fcntl.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/file.h>
#include <sys/stat.h>
#include <unistd.h>

#ifdef __APPLE__
#include <mach-o/dyld.h>
#endif

#define TRAILER_SIZE 72
#define TRAILER_MAGIC "BLITZSE1"
#define ALGO_XZ 1
#define ALGO_ZLIB 2

typedef int (*lzma_buf_decode_fn)(
    uint64_t *memlimit, uint32_t flags, void *allocator,
    const uint8_t *in, size_t *in_pos, size_t in_size,
    uint8_t *out, size_t *out_pos, size_t out_size);

typedef int (*zlib_uncompress_fn)(
    uint8_t *dest, unsigned long *destLen,
    const uint8_t *source, unsigned long sourceLen);

static void fail(const char *msg) {
    fprintf(stderr, "blitzts self-extract: %s\n", msg);
    exit(1);
}

static int self_path(char *buf, size_t cap) {
#ifdef __APPLE__
    uint32_t size = (uint32_t)cap;
    return _NSGetExecutablePath(buf, &size) == 0;
#else
    ssize_t n = readlink("/proc/self/exe", buf, cap - 1);
    if (n < 0) return 0;
    buf[n] = '\0';
    return 1;
#endif
}

static uint64_t read_le64(const uint8_t *p) {
    uint64_t v = 0;
    for (int i = 0; i < 8; i++) v |= (uint64_t)p[i] << (8 * i);
    return v;
}

static int write_all(int fd, const uint8_t *buf, size_t len) {
    size_t off = 0;
    while (off < len) {
        ssize_t n = write(fd, buf + off, len - off);
        if (n < 0) {
            if (errno == EINTR) continue;
            return 0;
        }
        off += (size_t)n;
    }
    return 1;
}

static int read_exact(FILE *f, uint8_t *buf, size_t len, long off) {
    if (fseek(f, off, SEEK_SET) != 0) return 0;
    return fread(buf, 1, len, f) == len;
}

static int ensure_dir(const char *path) {
    char buf[4600];
    size_t len = strlen(path);
    if (len >= sizeof(buf)) return 0;
    memcpy(buf, path, len + 1);
    for (size_t i = 1; i < len; i++) {
        if (buf[i] != '/') continue;
        buf[i] = '\0';
        if (mkdir(buf, 0755) != 0 && errno != EEXIST) return 0;
        buf[i] = '/';
    }
    return mkdir(buf, 0755) == 0 || errno == EEXIST;
}

static int decode(uint8_t algo, const uint8_t *in, size_t in_size,
                  uint8_t *out, size_t out_size) {
    if (algo == ALGO_XZ) {
        void *lib = dlopen("liblzma.so.5", RTLD_LAZY);
        if (!lib) fail("liblzma.so.5 not available at runtime");
        lzma_buf_decode_fn fn = (lzma_buf_decode_fn)dlsym(lib, "lzma_stream_buffer_decode");
        if (!fn) fail("lzma_stream_buffer_decode missing");
        uint64_t memlimit = UINT64_MAX;
        size_t in_pos = 0, out_pos = 0;
        /* LZMA_OK == 0 */
        int rc = fn(&memlimit, 0, NULL, in, &in_pos, in_size, out, &out_pos, out_size);
        dlclose(lib);
        return rc == 0 && out_pos == out_size && in_pos == in_size;
    }
    if (algo == ALGO_ZLIB) {
        void *lib = dlopen("libz.so.1", RTLD_LAZY);
        if (!lib) fail("libz.so.1 not available at runtime");
        zlib_uncompress_fn fn = (zlib_uncompress_fn)dlsym(lib, "uncompress");
        if (!fn) fail("uncompress missing");
        unsigned long dest_len = (unsigned long)out_size;
        int rc = fn(out, &dest_len, in, (unsigned long)in_size);
        dlclose(lib);
        return rc == 0 && (size_t)dest_len == out_size;
    }
    return 0;
}

int main(int argc, char **argv) {
    char self[4096];
    if (!self_path(self, sizeof(self))) fail("cannot locate own executable");

    FILE *f = fopen(self, "rb");
    if (!f) fail("cannot open own executable");
    if (fseek(f, 0, SEEK_END) != 0) fail("cannot seek own executable");
    long total = ftell(f);
    if (total < TRAILER_SIZE) fail("packed file too small");

    uint8_t trailer[TRAILER_SIZE];
    if (!read_exact(f, trailer, TRAILER_SIZE, total - TRAILER_SIZE))
        fail("cannot read trailer");
    if (memcmp(trailer, TRAILER_MAGIC, 8) != 0 || trailer[8] != 1)
        fail("invalid trailer magic or version");
    uint8_t algo = trailer[9];
    uint64_t payload_size = read_le64(trailer + 12);
    uint64_t original_size = read_le64(trailer + 20);
    if (payload_size == 0 || original_size == 0 ||
        payload_size > (uint64_t)total - TRAILER_SIZE)
        fail("invalid trailer sizes");
    long payload_off = total - (long)TRAILER_SIZE - (long)payload_size;

    char hex[65];
    static const char digits[] = "0123456789abcdef";
    for (int i = 0; i < 32; i++) {
        hex[i * 2] = digits[trailer[28 + i] >> 4];
        hex[i * 2 + 1] = digits[trailer[28 + i] & 0xf];
    }
    hex[64] = '\0';

    const char *base = getenv("XDG_CACHE_HOME");
    char home_cache[4200];
    if (!base || !*base) {
        const char *home = getenv("HOME");
        if (home && *home) {
            snprintf(home_cache, sizeof(home_cache), "%s/.cache", home);
            base = home_cache;
        } else {
            base = "/tmp";
        }
    }
    char dir[4600], cache[4700], tmp[4800], lockfile[4700];
    snprintf(dir, sizeof(dir), "%s/blitzts-self-extract/%s", base, hex);
    snprintf(cache, sizeof(cache), "%s/app", dir);
    snprintf(tmp, sizeof(tmp), "%s/app.tmp.%d", dir, (int)getpid());
    snprintf(lockfile, sizeof(lockfile), "%s/lock", dir);

    struct stat st;
    if (stat(cache, &st) == 0 && (uint64_t)st.st_size == original_size) {
        fclose(f);
        argv[0] = cache;
        execv(cache, argv);
        fail("cannot exec cached executable");
    }

    if (!ensure_dir(dir)) fail("cannot create cache directory");
    int lock = open(lockfile, O_CREAT | O_RDWR, 0644);
    if (lock < 0) fail("cannot open cache lock");
    if (flock(lock, LOCK_EX) != 0) fail("cannot lock cache");

    if (stat(cache, &st) == 0 && (uint64_t)st.st_size == original_size) {
        argv[0] = cache;
        execv(cache, argv);
        fail("cannot exec cached executable");
    }

    uint8_t *payload = malloc((size_t)payload_size);
    uint8_t *out = malloc((size_t)original_size);
    if (!payload || !out) fail("out of memory");
    if (!read_exact(f, payload, (size_t)payload_size, payload_off))
        fail("cannot read payload");
    fclose(f);

    if (!decode(algo, payload, (size_t)payload_size, out, (size_t)original_size))
        fail("payload decode failed");
    free(payload);

    int fd = open(tmp, O_CREAT | O_WRONLY | O_TRUNC, 0755);
    if (fd < 0) fail("cannot create temporary executable");
    int ok = write_all(fd, out, (size_t)original_size);
    close(fd);
    free(out);
    if (!ok) {
        unlink(tmp);
        fail("cannot write temporary executable");
    }
    if (rename(tmp, cache) != 0) {
        unlink(tmp);
        fail("cannot install cached executable");
    }

    argv[0] = cache;
    execv(cache, argv);
    fail("cannot exec extracted executable");
}
