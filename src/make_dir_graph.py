"""Generate a token-free directory-structure graph.json compatible with graphify."""
import json, os, hashlib, sys
from pathlib import Path

def make_graph(root: str, max_depth: int = 5, max_files: int = 2000):
    root = Path(root).resolve()
    nodes = []
    edges = []
    seen_dirs = set()

    def safe_id(p: Path) -> str:
        rel = p.relative_to(root)
        h = hashlib.md5(str(rel).encode()).hexdigest()[:8]
        return f"dir_{h}"

    def walk(p: Path, depth: int):
        if depth > max_depth:
            return
        if len(nodes) > max_files:
            return
        try:
            entries = sorted(p.iterdir(), key=lambda x: (not x.is_dir(), x.name))
        except PermissionError:
            return

        for entry in entries:
            if entry.name.startswith('.') or entry.name.startswith('@'):
                continue
            if entry.name in ('node_modules', '.git', '__pycache__', 'venv', '.venv'):
                continue

            nid = safe_id(entry)
            label = entry.name.encode('utf-8', errors='replace').decode('utf-8')
            file_type = "directory" if entry.is_dir() else "file"
            if nid not in seen_dirs:
                seen_dirs.add(nid)
                nodes.append({
                    "id": nid,
                    "label": label,
                    "file_type": file_type,
                    "source_file": str(entry.relative_to(root))
                })

            parent_id = safe_id(entry.parent) if entry.parent != root else "root"
            if parent_id not in seen_dirs and entry.parent == root:
                seen_dirs.add("root")
                nodes.insert(0, {
                    "id": "root",
                    "label": root.name,
                    "file_type": "directory",
                    "source_file": "."
                })

            edges.append({
                "source": parent_id,
                "target": nid,
                "relation": "contains",
                "confidence": "EXTRACTED",
                "confidence_score": 1.0,
                "source_file": str(entry.relative_to(root))
            })

            if entry.is_dir():
                walk(entry, depth + 1)

    walk(root, 0)

    return {
        "nodes": nodes,
        "edges": edges,
        "hyperedges": [],
        "input_tokens": 0,
        "output_tokens": 0
    }

if __name__ == "__main__":
    root = sys.argv[1]
    out = sys.argv[2] if len(sys.argv) > 2 else "graphify-out"
    graph = make_graph(root)
    out_path = Path(out) / "graphify-out"
    out_path.mkdir(parents=True, exist_ok=True)
    data = {"directed": False, "multigraph": False, "graph": {},
            "nodes": [{"id": n["id"], "label": n["label"], "file_type": n["file_type"],
                       "source_file": n["source_file"], "group": 1 if n["file_type"] == "directory" else 2}
                      for n in graph["nodes"]],
            "links": [{"source": e["source"], "target": e["target"], "relation": e["relation"],
                       "confidence": e["confidence"], "confidence_score": e["confidence_score"]}
                      for e in graph["edges"]]}
    raw = json.dumps(data, indent=2, ensure_ascii=False)
    (out_path / "graph.json").write_text(raw, encoding="utf-8")
    print(f"Directory graph: {len(graph['nodes'])} nodes, {len(graph['edges'])} edges -> {Path(out) / 'graphify-out/graph.json'}")
