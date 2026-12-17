// Run from the GPU demo directory. Exercise the unmodified desktop implementation.
using System;
using System.IO;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using CA.Modes;

class DesktopReference {
    const int Size = 512, Cells = Size * Size;
    static readonly IntPtr[] d = new IntPtr[11];
    static ITestableModel model;
    static readonly IntPtr pixels = Marshal.AllocHGlobal(4 * Cells);
    static readonly IntPtr palette = Marshal.AllocHGlobal(12 * 4);

    static void Step(int count) {
        model.Test(ref d[0], ref d[1], ref d[2], ref d[3], ref d[4], ref d[5],
                 ref d[6], ref d[7], ref d[8], ref d[9], ref d[10],
                 count, Size, Size, pixels, palette);
    }

    static unsafe void Main(string[] args) {
        string name = args.Length == 0 ? "gm-gas" : args[0];
        switch (name) {
            case "gm-gas": model = new GM_GAS(); break;
            case "primitive-diffusion": model = new Primitiv_Deffusion(); break;
            case "waves": model = new GreenbergEndGastings(); break;
            default: throw new ArgumentException(name);
        }
        byte[] state = File.ReadAllBytes("states/" + name + ".bin");
        int phaseScale = name == "gm-gas" ? 85 : 255;
        for (int i = 0; i < d.Length; i++) d[i] = Marshal.AllocHGlobal(2 * Cells);
        try {
            // Consume the one-time 700-grid wall placement before loading our translated chamber.
            Step(0);
            for (int c = 0; c < 4; c++)
                for (int i = 0; i < Cells; i++)
                    ((short*)d[c])[i] = (short)(state[4*i+c] / (c == 2 ? phaseScale : 255));
            using (var sha = SHA256.Create()) {
                for (int t = 1; t <= 100; t++) {
                    // Desktop locals are rebound on each Test call, so call once per generation.
                    Step(1);
                    for (int c = 0; c < 4; c++)
                        for (int i = 0; i < Cells; i++)
                            state[4*i+c] = (byte)(((short*)d[c])[i] * (c == 2 ? phaseScale : 255));
                    Console.WriteLine("{0} {1}", t, BitConverter.ToString(sha.ComputeHash(state)).Replace("-", "").ToLowerInvariant());
                }
            }
        } finally {
            foreach (var ptr in d) Marshal.FreeHGlobal(ptr);
            Marshal.FreeHGlobal(pixels);
            Marshal.FreeHGlobal(palette);
        }
    }
}
