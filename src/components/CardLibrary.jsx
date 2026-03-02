import { useState, useRef } from "react";

// 個別のカードコンポーネントでスワイプ状態を管理
function LibraryCardItem({ card, onAddToDeck, onAddToSuper, onAddToGr, onDelete, onStartEditing }) {
  const [touchStartX, setTouchStartX] = useState(null);
  const [touchStartY, setTouchStartY] = useState(null); // ★縦位置も記録
  const [swipeOffset, setSwipeOffset] = useState(0);
  const isSwiping = useRef(false);
  const isScrolling = useRef(false); // ★スクロール中か判定

  const handleTouchStart = (e) => {
    setTouchStartX(e.touches[0].clientX);
    setTouchStartY(e.touches[0].clientY);
    isSwiping.current = false;
    isScrolling.current = false;
  };

  const handleTouchMove = (e) => {
    if (touchStartX === null || isScrolling.current) return;
    
    const currentX = e.touches[0].clientX;
    const currentY = e.touches[0].clientY;
    const diffX = currentX - touchStartX;
    const diffY = currentY - touchStartY;

    // 初動で縦の動きが大きい場合はスクロールとみなす
    if (!isSwiping.current && Math.abs(diffY) > Math.abs(diffX) && Math.abs(diffY) > 5) {
      isScrolling.current = true;
      return;
    }
    
    // 一定以上の横の動きがあればスワイプとみなす
    if (Math.abs(diffX) > 10) {
      isSwiping.current = true;
      setSwipeOffset(diffX);
    }
  };

  const handleTouchEnd = () => {
    if (isScrolling.current) {
      // スクロールしただけなら何もしない
    } else if (swipeOffset < -60) {
      // 左スワイプ：超次元
      onAddToSuper(card.url);
    } else if (swipeOffset > 60) {
      // 右スワイプ：GR
      onAddToGr(card.url);
    } else if (!isSwiping.current && touchStartX !== null) {
      // タップ：メイン
      onAddToDeck(card.url);
    }
    setTouchStartX(null);
    setTouchStartY(null);
    setSwipeOffset(0);
  };

  const handleClick = (e) => {
    if (e.pointerType === 'mouse' || !('ontouchstart' in window)) {
       onAddToDeck(card.url);
    }
  };

  return (
    <div style={{ 
      background: "#252525", borderRadius: "8px", overflow: "hidden", 
      border: "1px solid #333", display: "flex", flexDirection: "column",
      position: "relative",
      touchAction: "pan-y" // ★縦スクロールを許可
    }}>
      {/* 背景インジケーター */}
      {/* 左スワイプで見える右側の背景 (超次元) */}
      <div style={{ 
        position: "absolute", top: 0, left: 0, width: "100%", height: "100%", 
        background: "#28a745", display: "flex", alignItems: "center", justifyContent: "flex-end",
        paddingRight: "20px", color: "white", fontWeight: "bold", zIndex: 1 
      }}>
        超次元
      </div>
      {/* 右スワイプで見える左側の背景 (GR) */}
      <div style={{ 
        position: "absolute", top: 0, left: 0, width: "100%", height: "100%", 
        background: "#ffc107", display: "flex", alignItems: "center", justifyContent: "flex-start",
        paddingLeft: "20px", color: "#333", fontWeight: "bold", zIndex: 1 
      }}>
        GR
      </div>

      <div 
        style={{ 
          position: "relative", cursor: "pointer", flex: 1,
          transform: `translateX(${swipeOffset}px)`,
          transition: touchStartX === null ? "transform 0.3s" : "none",
          zIndex: 2,
          background: "#252525"
        }} 
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onClick={handleClick}
      >
        <img src={card.url} alt={card.name} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block", aspectRatio: "2/3" }} />
        
        {/* ★コストバッジ */}
        {card.cost && (
          <div style={{ 
            position: "absolute", top: "4px", left: "4px", 
            width: "24px", height: "24px", borderRadius: "50%", 
            background: "#ffd700", color: "#333", border: "2px solid #333",
            display: "flex", alignItems: "center", justifyContent: "center", 
            fontWeight: "bold", fontSize: "0.8rem", zIndex: 5 
          }}>
            {card.cost}
          </div>
        )}

        <div style={{ position: "absolute", bottom: 0, width: "100%", background: "rgba(0,0,0,0.7)", color: "white", fontSize: "0.75rem", padding: "4px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
          {card.name}
        </div>

        {/* スワイプ中のインジケーター */}
        {Math.abs(swipeOffset) > 20 && (
          <div style={{
            position: "absolute", top: 0, left: 0, width: "100%", height: "100%",
            background: swipeOffset < 0 ? "rgba(40,167,69,0.3)" : "rgba(255,193,7,0.3)",
            display: "flex", alignItems: "center", justifyContent: "center",
            color: swipeOffset < 0 ? "white" : "#333", fontWeight: "bold", fontSize: "0.9rem", zIndex: 10,
            pointerEvents: "none"
          }}>
            {swipeOffset < -60 ? "次元追加！" : swipeOffset > 60 ? "GR追加！" : swipeOffset < 0 ? "次元へ" : "GRへ"}
          </div>
        )}
      </div>
      
      <div style={{ padding: "8px 4px", display: "flex", justifyContent: "space-around", background: "#1e1e1e", borderTop: "1px solid #333", zIndex: 3 }}>
        <button onClick={() => onStartEditing(card)} style={{ fontSize: "0.8rem", padding: "6px 10px", border: "1px solid #555", background: "transparent", color: "#aaa", borderRadius: "4px" }}>編集</button>
        <button onClick={() => onDelete(card.id)} style={{ fontSize: "0.8rem", padding: "6px 10px", color: "#ff6b6b", border: "none", background: "transparent" }}>削除</button>
      </div>
    </div>
  );
}

export default function CardLibrary({ library, onAddToDeck, onAddToSuper, onAddToGr, onDelete, onUpdate, existingTags }) {
  const [filterTag, setFilterTag] = useState("ALL");
  const [searchName, setSearchName] = useState("");
  const [searchCost, setSearchCost] = useState(""); // ★コスト検索用
  const [isTagsExpanded, setIsTagsExpanded] = useState(false);

  const [editingId, setEditingId] = useState(null);
  const [editData, setEditData] = useState({ name: "", url: "", tags: [], cost: "", newTag: "" });

  const startEditing = (card) => {
    setEditingId(card.id);
    setEditData({ 
      name: card.name, 
      url: card.url, 
      tags: card.tags || [], 
      cost: card.cost || "", // コストも編集可能に
      newTag: "" 
    });
  };

  const cancelEditing = () => { setEditingId(null); setEditData(null); };
  
  const saveEditing = () => {
    onUpdate(editingId, { 
      name: editData.name, 
      url: editData.url, 
      tags: editData.tags,
      cost: editData.cost // コスト更新
    });
    setEditingId(null);
  };

  const removeEditTag = (tag) => { setEditData({ ...editData, tags: editData.tags.filter(t => t !== tag) }); };
  
  const addEditTag = () => {
    const val = editData.newTag.trim();
    if (val && !editData.tags.includes(val)) {
      setEditData({ ...editData, tags: [...editData.tags, val], newTag: "" });
    }
  };

  const filteredCards = library.filter(card => {
    const tagMatch = filterTag === "ALL" || (card.tags && card.tags.includes(filterTag));
    const nameMatch = card.name && card.name.toLowerCase().includes(searchName.toLowerCase());
    // ★コスト一致判定（入力がある場合のみ）
    const costMatch = searchCost === "" || (card.cost != null && String(card.cost) === searchCost);
    return tagMatch && nameMatch && costMatch;
  });

  return (
    <div className="card-box" style={{ border: "none", padding: 0, background: "transparent" }}>
      <h3 style={{ margin: "0 0 15px 0", borderLeft: "5px solid #007bff", paddingLeft: "15px" }}>カード図鑑</h3>
      
      {/* 検索 & フィルタ */}
      <div className="card-box" style={{ marginBottom: "20px" }}>
        <div style={{ display: "flex", gap: "10px", marginBottom: "15px" }}>
          {/* コスト検索欄 */}
          <input 
            className="input-field"
            type="number" 
            placeholder="コスト" 
            value={searchCost}
            onChange={(e) => setSearchCost(e.target.value)}
            style={{ width: "80px" }}
          />
          <input 
            className="input-field"
            type="text" 
            placeholder="カード名で検索..." 
            value={searchName}
            onChange={(e) => setSearchName(e.target.value)}
            style={{ flex: 1 }}
          />
        </div>

        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "10px" }}>
          <span style={{ fontSize: "0.9rem", color: "#aaa" }}>
            絞り込み: <span style={{color:"white", fontWeight:"bold"}}>{filterTag !== "ALL" ? filterTag : "すべて"}</span>
          </span>
          <button 
            onClick={() => setIsTagsExpanded(!isTagsExpanded)}
            style={{ fontSize: "0.9rem", background: "none", border: "none", color: "#007bff", padding: "10px" }}
          >
            {isTagsExpanded ? "▲ 閉じる" : "▼ タグ選択"}
          </button>
        </div>

        {isTagsExpanded && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", animation: "fadeIn 0.2s" }}>
            <button 
              onClick={() => setFilterTag("ALL")}
              style={{ padding: "8px 16px", borderRadius: "20px", border: "1px solid #555", background: filterTag === "ALL" ? "#e0e0e0" : "#333", color: filterTag === "ALL" ? "#000" : "#fff" }}
            >
              すべて
            </button>
            {existingTags.map(tag => (
              <button 
                key={tag} onClick={() => setFilterTag(tag)}
                style={{ padding: "8px 16px", borderRadius: "20px", border: "1px solid #555", background: filterTag === tag ? "#007bff" : "#333", color: "#fff" }}
              >
                {tag}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* カード一覧 */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(105px, 1fr))", gap: "12px" }}>
        {filteredCards.length === 0 && <p style={{ color: "#777", gridColumn: "1 / -1", textAlign: "center", padding: "20px" }}>該当なし</p>}
        
        {filteredCards.map((card) => {
          if (editingId === card.id) {
            // 編集モード
            return (
              <div key={card.id} className="card-box" style={{ gridColumn: "span 2", borderColor: "#007bff" }}>
                <div style={{marginBottom: "10px", fontWeight: "bold", color: "#007bff"}}>編集中</div>
                <div style={{display:"flex", gap:"5px", marginBottom:"8px"}}>
                   <input className="input-field" type="number" value={editData.cost} onChange={(e) => setEditData({...editData, cost: e.target.value})} placeholder="コスト" style={{ width: "60px" }} />
                   <input className="input-field" value={editData.name} onChange={(e) => setEditData({...editData, name: e.target.value})} placeholder="名前" style={{ flex: 1 }} />
                </div>
                <input className="input-field" value={editData.url} onChange={(e) => setEditData({...editData, url: e.target.value})} placeholder="URL" style={{ marginBottom: "8px" }} />
                
                <div style={{ background: "#222", padding: "10px", marginBottom: "10px", borderRadius: "6px" }}>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", marginBottom: "10px" }}>
                    {editData.tags.map(tag => (
                      <span key={tag} style={{ background: "#444", fontSize: "0.8rem", padding: "4px 8px", borderRadius: "4px", color: "#fff" }}>
                        {tag} <span onClick={() => removeEditTag(tag)} style={{ color: "#ff6b6b", marginLeft:"5px", fontWeight: "bold" }}>×</span>
                      </span>
                    ))}
                  </div>
                  <div style={{ display: "flex", gap: "5px" }}>
                    <input className="input-field" value={editData.newTag} onChange={(e) => setEditData({...editData, newTag: e.target.value})} placeholder="タグ追加" style={{ padding: "8px" }} />
                    <button className="btn btn-outline" onClick={addEditTag}>+</button>
                  </div>
                </div>

                <div style={{ display: "flex", gap: "10px" }}>
                  <button className="btn btn-primary" onClick={saveEditing} style={{ flex: 1 }}>保存</button>
                  <button className="btn btn-outline" onClick={cancelEditing} style={{ flex: 1 }}>中止</button>
                </div>
              </div>
            );
          }

          // 通常表示
          return (
            <LibraryCardItem 
              key={card.id}
              card={card}
              onAddToDeck={onAddToDeck}
              onAddToSuper={onAddToSuper}
              onAddToGr={onAddToGr}
              onDelete={onDelete}
              onStartEditing={startEditing}
            />
          );
        })}
      </div>
      <style>{`@keyframes fadeIn { from { opacity: 0; transform: translateY(-10px); } to { opacity: 1; transform: translateY(0); } }`}</style>
    </div>
  );
}
