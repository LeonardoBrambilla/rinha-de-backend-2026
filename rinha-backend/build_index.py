# scripts/build_index.py
import json, gzip, struct, numpy as np
from sklearn.cluster import MiniBatchKMeans

DIMS = 14
N_CLUSTERS = 128  # Ajuste: mais clusters = mais preciso, mas mais lento

print("📦 Carregando references.json.gz...")
with gzip.open("references.json.gz", "rt") as f:
    data = json.load(f)

vectors = np.array([item["vector"] for item in data], dtype=np.float32)
labels = np.array([1 if item["label"] == "fraud" else 0 for item in data], dtype=np.int8)

print(f"✓ {len(vectors)} vetores carregados")

# Quantização: float[0,1] → byte[-127,127]
print("🔢 Quantizando para byte...")
vectors_int8 = np.clip(np.round(vectors * 127).astype(np.int8), -127, 127)

# Clustering IVF
print(f"🎯 Treinando {N_CLUSTERS} clusters (MiniBatchKMeans)...")
kmeans = MiniBatchKMeans(n_clusters=N_CLUSTERS, batch_size=4096, random_state=42)
kmeans.fit(vectors)

centroids = kmeans.cluster_centers_.astype(np.float32)
assignments = kmeans.predict(vectors)

# Constrói listas invertidas
print("📋 Construindo listas invertidas...")
list_offsets = [0]
list_sizes = []
for c in range(N_CLUSTERS):
    size = np.sum(assignments == c)
    list_sizes.append(int(size))
    list_offsets.append(list_offsets[-1] + size)

# Reordena vetores por cluster
print("🔄 Reordenando vetores...")
sorted_idx = np.argsort(assignments)
vectors_sorted = vectors_int8[sorted_idx]
labels_sorted = labels[sorted_idx]

# Salva em formato binário eficiente
print("💾 Salvando index.bin...")
with open("index.bin", "wb") as f:
    # Header: magic, version, count, dims, clusters, nprobe
    f.write(struct.pack('<IIIIII', 0x52494E48, 5, len(vectors), DIMS, N_CLUSTERS, 10))
    # Vectors: byte[count * dims]
    f.write(vectors_sorted.tobytes())
    # Labels: byte[count]
    f.write(labels_sorted.tobytes())
    # Centroids: float[clusters * dims]
    f.write(centroids.tobytes())
    # List sizes: int[clusters]
    f.write(np.array(list_sizes, dtype=np.int32).tobytes())

print(f"✅ Index pronto: {len(vectors)} vetores, {N_CLUSTERS} clusters")
print(f"📊 Distribuição: min={min(list_sizes)}, max={max(list_sizes)}, avg={np.mean(list_sizes):.0f}")
