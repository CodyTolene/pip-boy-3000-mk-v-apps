# Native renderer build

The Mk V repository currently builds TypeScript only. The native binary is
shipped as a data asset with its C source and original procedural artwork for
reproducibility.

Use LLVM Embedded Toolchain for Arm 19.1.5. From this directory, compile and
link with the native linker script from the 3000A repository at
[fd217b8fb4e788b3e0d00089a312e9115dd70f4a](https://github.com/CodyTolene/pip-boy-3000-holotapes/blob/fd217b8fb4e788b3e0d00089a312e9115dd70f4a/.scripts/build/native.ld)
(saved locally as `native.ld`):

```sh
clang --target=thumbv7em-none-eabi -mcpu=cortex-m4 -mthumb -mfloat-abi=soft -Oz -fropi -ffunction-sections -fdata-sections -ffreestanding -fno-builtin -nostdlib -fno-exceptions -fno-unwind-tables -fno-asynchronous-unwind-tables -c RENDER.c -o render.o
ld.lld -T native.ld --defsym=__image_base=0 -e 0 -nostdlib render.o -o render.elf
llvm-objcopy -O binary --only-section=.text render.elf RENDER.bin
```

This position-independent renderer uses app-owned command and pixel scratch
buffers. It draws static RGB565 scanlines and partial rows, never writes
firmware or LCD timing, and probes the expected native ABI before the first
draw.
