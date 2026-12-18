// Only the Ubuntu CI build uses these compiler, encoder and WebGL outputs.
// Bind each to the reviewed release asset so a new release requires a new comparison.
const differences = {
  "tidewire": {
    "portal.sunvox": {
      release: "4b9862a9232cfea27140eb99c956903a2fbc2e42fb36f7165faa7cf28ef5a1ce", releaseBytes: 4207203,
      sha256: "8a8fb152aae7e9bb1b4fdfda8ebb1907592c837ed81a6219c2befacad24442cb", bytes: 4207213,
    },
    "scene.wasm": {
      release: "4fa9a12ad4c1f7fa1c353324297bd4b7f5568d1a4e0d4b132d8f38e352e42730", releaseBytes: 156860,
      sha256: "6b6f87f28faf5749a446c82df9364dd4514ed46f35a1c31f14c858a21fa41a23", bytes: 163738,
    },
    "poster.webp": {
      release: "bf7ad85026179b428a5a832f67e8b818f2b050237db28def8b010b8a2103e13e", releaseBytes: 526196,
      sha256: "450d5f936be52d4a71715e35316cfae05192dd901e7feb226e38e88aa25de922", bytes: 526258,
    },
  },
  "double-take": {
    "backdrop.webp": {
      release: "3ce01035701797b7849ce750de21ed9dab88fdf10ce1fd74450326d741a46573", releaseBytes: 27076,
      sha256: "59c61a0c17214454eb336c49f4f42bd8efb90b51a1f4dabf02e4e64767eff270", bytes: 27130,
    },
    "cats.webp": {
      release: "0f49c98594bb69120d3dca16b4629d07447f90739ca198ec511867503ea344c8", releaseBytes: 48072,
      sha256: "3def3fa1e9a3ccfebdae2f6ce59565daf797dd0e5f86ea469cab66bef69c4241", bytes: 48036,
    },
    "poster.webp": {
      release: "4f56803ddd0fdb554adcbe96f3a1669fa9c8b9b477fe35975da15417a1a0f07b", releaseBytes: 217404,
      sha256: "b6eb72e5f10f2065b993cd5396cd023e06ef4d87896e2267ffa5ed03e7fd031b", bytes: 217284,
    },
    "thumb.webp": {
      release: "3cb5e6fb9f59cec2bfcbe351ebd1f4218d05c54c1fd86da55d1f26b86054944a", releaseBytes: 42764,
      sha256: "f0137c71d69f1d2f6f42b0e6478474c53167bae2e8848fc46594ec6dccd62048", bytes: 42788,
    },
  },
};

export const ubuntuPortalHash = differences.tidewire["portal.sunvox"].sha256;

export function ubuntuVideoRecord(release) {
  const expected = structuredClone(release);
  for (const [name, variant] of Object.entries(differences[release.slug] ?? {})) {
    const path = "video-media/" + release.slug + "/" + name;
    const asset = expected.assets.find(item => item.path === path);
    if (asset?.sha256 !== variant.release || asset.bytes !== variant.releaseBytes) {
      throw new Error("Release asset changed. Recheck the Ubuntu build of " + path);
    }
    asset.sha256 = variant.sha256;
    asset.bytes = variant.bytes;
  }
  return expected;
}
