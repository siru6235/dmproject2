import { useState, useEffect, useRef } from "react";
import { auth, db } from "../firebase";
import { doc, getDoc, collection, addDoc, query, orderBy, onSnapshot, deleteDoc, updateDoc, setDoc } from "firebase/firestore";
import { useParams, useNavigate } from "react-router-dom";
import html2canvas from "html2canvas";

import CardRegister from "../components/CardRegister";
import CardLibrary from "../components/CardLibrary";

export default function DeckBuilder() {
  const { deckId } = useParams();
  const navigate = useNavigate();
  const user = auth.currentUser;
  
  // デッキデータ
  const [deckName, setDeckName] = useState("");
  const [deckTags, setDeckTags] = useState([]);
  const [deckCards, setDeckCards] = useState([]);
  const [superCards, setSuperCards] = useState([]); // ★超次元
  const [grCards, setGrCards] = useState([]); // ★GR
  const [newDeckTag, setNewDeckTag] = useState("");
  
  const isEditMode = !!deckId;

  // ライブラリデータ
  const [library, setLibrary] = useState([]);
  const [statusMsg, setStatusMsg] = useState("");
  
  // UI制御
  const [isLibraryOpen, setIsLibraryOpen] = useState(false);
  const [isDeckMinimized, setIsDeckMinimized] = useState(false);
  const [isSuperMinimized, setIsSuperMinimized] = useState(false); // ★超次元最小化
  const [isGrMinimized, setIsGrMinimized] = useState(false); // ★GR最小化
  
  // ★画像保存用ステート: trueの時だけCORS属性を付与して再レンダリングする
  const [isCapturing, setIsCapturing] = useState(false);
  const [isImportOpen, setIsImportOpen] = useState(false); // ★インポートダイアログ
  const [importText, setImportText] = useState("");
  
  const deckGridRef = useRef(null);

  // --- データ読み込み ---
  useEffect(() => {
    if (!user) return;

    const q = query(collection(db, "users", user.uid, "library"), orderBy("createdAt", "desc"));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setLibrary(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
    });

    const loadDeck = async () => {
      if (isEditMode) {
        const docRef = doc(db, "users", user.uid, "decks", deckId);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          const data = docSnap.data();
          setDeckName(data.name || "");
          setDeckTags(data.tags || []);
          setDeckCards(data.cards || []);
          setSuperCards(data.superCards || []); // ★超次元
          setGrCards(data.grCards || []); // ★GR
        } else {
          alert("デッキが見つかりません");
          navigate("/decks");
        }
      }
    };
    loadDeck();

    return () => unsubscribe();
  }, [user, deckId, isEditMode, navigate]);

  // --- ロジック ---
  const allExistingTags = Array.from(new Set(library.flatMap(card => card.tags || []))).sort();

  const addToDeck = (url) => {
    if (deckCards.length >= 40) { alert("メインデッキは40枚までです"); return; }
    setDeckCards([...deckCards, url]);
  };

  const addToSuper = (url) => {
    if (superCards.length >= 24) { alert("超次元ゾーンは24枚までです"); return; }
    setSuperCards([...superCards, url]);
  };

  const addToGr = (url) => {
    if (grCards.length >= 12) { alert("GRゾーンは12枚までです"); return; }
    setGrCards([...grCards, url]);
  };

  const removeFromDeck = (indexToRemove) => {
    setDeckCards(deckCards.filter((_, i) => i !== indexToRemove));
  };

  const removeFromSuper = (indexToRemove) => {
    setSuperCards(superCards.filter((_, i) => i !== indexToRemove));
  };

  const removeFromGr = (indexToRemove) => {
    setGrCards(grCards.filter((_, i) => i !== indexToRemove));
  };

  const saveDeck = async () => {
    if (!user) return;
    if (!deckName.trim()) { alert("デッキ名を入力してください"); return; }

    setStatusMsg("保存中...");
    try {
      const deckData = {
        name: deckName,
        tags: deckTags,
        cards: deckCards,
        superCards: superCards, // ★超次元
        grCards: grCards, // ★GR
        updatedAt: new Date()
      };

      if (isEditMode) {
        await updateDoc(doc(db, "users", user.uid, "decks", deckId), deckData);
        setStatusMsg("✅ 更新完了");
      } else {
        const docRef = await addDoc(collection(db, "users", user.uid, "decks"), {
          ...deckData,
          createdAt: new Date()
        });
        setStatusMsg("✅ 作成完了");
        navigate(`/deck/edit/${docRef.id}`, { replace: true });
      }
      setTimeout(() => setStatusMsg(""), 2000);
    } catch (e) {
      console.error(e);
      setStatusMsg("❌ エラー");
    }
  };

  // ★新しい画像保存ロジック
  const exportImage = async () => {
    if (!deckGridRef.current) return;
    if (deckCards.length === 0) { alert("カードがありません"); return; }
    
    // 1. 最小化を解除 & キャプチャモード(CORS有効化)ON
    setIsDeckMinimized(false);
    setIsCapturing(true);

    setStatusMsg("画像生成準備中...");

    // 2. Reactが再レンダリングして画像を読み込み直す時間を十分に確保する
    setTimeout(async () => {
      try {
        setStatusMsg("📸 撮影中...");
        
        const canvas = await html2canvas(deckGridRef.current, {
          useCORS: true, // これがないと外部画像は描画されない
          allowTaint: false, // Taint許可するとダウンロードできなくなるのでfalse
          backgroundColor: "#1e1e1e",
          scale: 2,
          logging: false
        });
        
        const link = document.createElement("a");
        link.download = `${deckName || "deck"}.png`;
        link.href = canvas.toDataURL("image/png");
        link.click();
        setStatusMsg("✅ 画像保存完了");

      } catch (error) {
        console.error(error);
        alert("画像の保存に失敗しました。\nWiki等の直リンク画像はセキュリティ制限により保存できません。");
      } finally {
        // 3. 元に戻す
        setIsCapturing(false);
        setTimeout(() => setStatusMsg(""), 2000);
      }
    }, 1500); // 1.5秒待機（画像の再ロード待ち）
  };

  // --- カード登録 ---
  const addDeckTag = () => {
    const val = newDeckTag.trim();
    if (val && !deckTags.includes(val)) {
      setDeckTags([...deckTags, val]);
      setNewDeckTag("");
    }
  };

  const handleRegisterCard = async (name, url, tags, cost) => {
    if (!name || !url) return;
    await addDoc(collection(db, "users", user.uid, "library"), { 
      name, url, tags, cost: cost || null, createdAt: new Date() 
    });
    setStatusMsg("登録しました");
    setTimeout(() => setStatusMsg(""), 2000);
  };
  const handleDeleteCard = async (id) => {
    if(!window.confirm("図鑑から削除しますか？")) return;
    await deleteDoc(doc(db, "users", user.uid, "library", id));
  };
  const handleUpdateCard = async (id, newData) => await updateDoc(doc(db, "users", user.uid, "library", id), newData);

  // --- テキストインポートロジック ---
  const importFromText = () => {
    const lines = importText.split("\n");
    const newMain = [];
    const newSuper = [];
    const newGr = [];
    
    let currentZone = "main"; // デフォルト

    lines.forEach(line => {
      const text = line.trim();
      if (!text) return;

      // セクション切り替えの検知 (簡易)
      if (text.includes("超次元") || text.includes("超次元ゾーン")) { currentZone = "super"; return; }
      if (text.includes("GR") || text.includes("GRゾーン")) { currentZone = "gr"; return; }
      if (text.includes("メイン") || text.includes("メインデッキ")) { currentZone = "main"; return; }

      // 「4 x カード名」または「カード名 x4」の解析
      let name = "";
      let count = 1;
      
      const matchPrefix = text.match(/^(\d+)\s*[x×*]\s*(.+)$/);
      const matchSuffix = text.match(/^(.+?)\s*[x×*]\s*(\d+)$/);

      if (matchPrefix) {
        count = parseInt(matchPrefix[1]);
        name = matchPrefix[2].trim();
      } else if (matchSuffix) {
        name = matchSuffix[1].trim();
        count = parseInt(matchSuffix[2]);
      } else {
        name = text;
      }

      // 図鑑から名前で検索
      const libraryCard = library.find(c => c.name === name);
      if (libraryCard) {
        for (let i = 0; i < count; i++) {
          if (currentZone === "main" && newMain.length < 40) newMain.push(libraryCard.url);
          if (currentZone === "super" && newSuper.length < 24) newSuper.push(libraryCard.url);
          if (currentZone === "gr" && newGr.length < 12) newGr.push(libraryCard.url);
        }
      }
    });

    setDeckCards([...deckCards, ...newMain].slice(0, 40));
    setSuperCards([...superCards, ...newSuper].slice(0, 24));
    setGrCards([...grCards, ...newGr].slice(0, 12));
    setIsImportOpen(false);
    setImportText("");
    setStatusMsg("インポート完了（図鑑にないカードは無視されました）");
    setTimeout(() => setStatusMsg(""), 3000);
  };


  return (
    <div style={{ paddingBottom: "100px", maxWidth: "800px", margin: "0 auto" }}>
      
      {/* ヘッダー */}
      <div style={{ background: "#1e1e1e", padding: "15px", borderBottom: "1px solid #333" }}>
        <div style={{ display: "flex", gap: "10px", marginBottom: "10px" }}>
          <input 
            className="input-field" 
            placeholder="デッキ名" 
            value={deckName} 
            onChange={e => setDeckName(e.target.value)}
            style={{ flex: 1, fontSize: "1.1rem", fontWeight: "bold" }}
          />
          <button className="btn btn-primary" onClick={saveDeck} style={{ minWidth: "80px" }}>保存</button>
        </div>

        <div style={{ display: "flex", gap: "10px", alignItems: "center", marginBottom: "5px" }}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "5px", flex: 1 }}>
            {deckTags.map(tag => (
              <span key={tag} style={{ background: "#333", color: "#ddd", padding: "2px 8px", borderRadius: "10px", fontSize: "0.8rem", display: "flex", alignItems: "center" }}>
                {tag} <span onClick={() => setDeckTags(deckTags.filter(t => t !== tag))} style={{ marginLeft: "5px", color: "#ff6b6b", cursor: "pointer" }}>×</span>
              </span>
            ))}
            <div style={{ display: "flex", alignItems: "center", gap: "5px" }}>
              <input 
                placeholder="+タグ" 
                value={newDeckTag} 
                onChange={e => setNewDeckTag(e.target.value)}
                style={{ background: "transparent", border: "none", borderBottom: "1px solid #555", color: "#fff", width: "60px", fontSize: "0.8rem" }}
              />
              <button onClick={addDeckTag} style={{ background: "none", border: "none", color: "#007bff", fontSize: "1rem" }}>+</button>
            </div>
          </div>
          <span style={{ color: "#42a5f5", fontSize:"0.8rem" }}>{statusMsg}</span>
        </div>
      </div>

      {/* デッキ表示エリア */}
      <div style={{ position: "sticky", top: "56px", zIndex: 50, background: "#121212", borderBottom: "2px solid #333", boxShadow: "0 4px 6px rgba(0,0,0,0.5)" }}>
        
        <div style={{ padding: "5px 10px", background: "#252525", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span style={{ color: "#aaa", fontSize: "0.8rem" }}>
            {deckName || "名称未設定"} ({deckCards.length}/40)
          </span>
          <div style={{ display: "flex", gap: "10px" }}>
            <button onClick={() => setIsImportOpen(true)} className="btn btn-outline" style={{ fontSize: "0.7rem", padding: "2px 8px", borderColor: "#007bff", color: "#007bff" }}>
              📥 テキスト読込
            </button>
            <button onClick={exportImage} disabled={isCapturing} className="btn btn-outline" style={{ fontSize: "0.7rem", padding: "2px 8px", borderColor: "#555", color: "#ddd" }}>
              {isCapturing ? "生成中..." : "📷 画像保存"}
            </button>
            <button 
              onClick={() => setIsDeckMinimized(!isDeckMinimized)} 
              className="btn btn-outline" 
              style={{ fontSize: "0.7rem", padding: "2px 8px", borderColor: "#555", color: "#ddd" }}
            >
              {isDeckMinimized ? "▼ 展開" : "▲ 最小化"}
            </button>
          </div>
        </div>

        {/* 画像化するコンテナ */}
        {(!isDeckMinimized || !isSuperMinimized || !isGrMinimized || isCapturing) && (
          <div 
            ref={deckGridRef} 
            style={{ padding: "5px", background: "#1e1e1e", maxHeight: isCapturing ? "none" : "60vh", overflowY: "auto" }}
          >
            {/* メインデッキ */}
            {(!isDeckMinimized || isCapturing) && (
              <div style={{ marginBottom: isCapturing || !isSuperMinimized || !isGrMinimized ? "15px" : "0" }}>
                <div style={{ fontSize: "0.7rem", color: "#888", marginBottom: "3px" }}>MAIN DECK ({deckCards.length}/40)</div>
                <div style={{ 
                  display: "grid", 
                  gridTemplateColumns: "repeat(5, 1fr)", 
                  gap: "2px",
                  minHeight: "80px"
                }}>
                  {deckCards.map((url, index) => (
                    <div key={index} style={{ position: "relative", cursor: "pointer" }} onClick={() => removeFromDeck(index)}>
                      <img 
                        src={url} 
                        crossOrigin={isCapturing ? "anonymous" : undefined}
                        style={{ width: "100%", height: "auto", borderRadius: "2px", display: "block" }} 
                      />
                    </div>
                  ))}
                  {[...Array(Math.max(0, 40 - deckCards.length))].map((_, i) => (
                    <div key={`empty-${i}`} style={{ border: "1px dashed #444", borderRadius: "2px", aspectRatio: "2/3", background: "rgba(255,255,255,0.05)" }}></div>
                  ))}
                </div>
              </div>
            )}

            {/* 超次元ゾーン */}
            {(!isSuperMinimized || isCapturing) && (
              <div style={{ marginBottom: isCapturing || !isGrMinimized ? "15px" : "0" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "3px" }}>
                  <div style={{ fontSize: "0.7rem", color: "#888" }}>SUPER DIMENSIONAL ({superCards.length}/24)</div>
                  {!isCapturing && (
                    <button 
                      onClick={() => setIsSuperMinimized(!isSuperMinimized)} 
                      style={{ background: "none", border: "none", color: "#666", fontSize: "0.7rem" }}
                    >
                      {isSuperMinimized ? "▼" : "▲"}
                    </button>
                  )}
                </div>
                <div style={{ 
                  display: "grid", 
                  gridTemplateColumns: "repeat(4, 1fr)", 
                  gap: "2px",
                  minHeight: "40px",
                  borderTop: "1px solid #333",
                  paddingTop: "5px"
                }}>
                  {superCards.map((url, index) => (
                    <div key={index} style={{ position: "relative", cursor: "pointer" }} onClick={() => removeFromSuper(index)}>
                      <img 
                        src={url} 
                        crossOrigin={isCapturing ? "anonymous" : undefined}
                        style={{ width: "100%", height: "auto", borderRadius: "2px", display: "block" }} 
                      />
                    </div>
                  ))}
                  {[...Array(Math.max(0, 24 - superCards.length))].map((_, i) => (
                    <div key={`empty-super-${i}`} style={{ border: "1px dashed #444", borderRadius: "2px", aspectRatio: "2/3", background: "rgba(255,255,255,0.05)" }}></div>
                  ))}
                </div>
              </div>
            )}

            {/* GRゾーン */}
            {(!isGrMinimized || isCapturing) && (
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "3px" }}>
                  <div style={{ fontSize: "0.7rem", color: "#888" }}>GR ZONE ({grCards.length}/12)</div>
                  {!isCapturing && (
                    <button 
                      onClick={() => setIsGrMinimized(!isGrMinimized)} 
                      style={{ background: "none", border: "none", color: "#666", fontSize: "0.7rem" }}
                    >
                      {isGrMinimized ? "▼" : "▲"}
                    </button>
                  )}
                </div>
                <div style={{ 
                  display: "grid", 
                  gridTemplateColumns: "repeat(4, 1fr)", 
                  gap: "2px",
                  minHeight: "40px",
                  borderTop: "1px solid #333",
                  paddingTop: "5px"
                }}>
                  {grCards.map((url, index) => (
                    <div key={index} style={{ position: "relative", cursor: "pointer" }} onClick={() => removeFromGr(index)}>
                      <img 
                        src={url} 
                        crossOrigin={isCapturing ? "anonymous" : undefined}
                        style={{ width: "100%", height: "auto", borderRadius: "2px", display: "block" }} 
                      />
                    </div>
                  ))}
                  {[...Array(Math.max(0, 12 - grCards.length))].map((_, i) => (
                    <div key={`empty-gr-${i}`} style={{ border: "1px dashed #444", borderRadius: "2px", aspectRatio: "2/3", background: "rgba(255,255,255,0.05)" }}></div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <div style={{ padding: "10px" }}>
        
        <CardRegister onRegister={handleRegisterCard} existingTags={allExistingTags} />

        <hr style={{ margin: "20px 0", borderTop: "1px solid #333" }} />

        <button 
          onClick={() => setIsLibraryOpen(!isLibraryOpen)} 
          className="btn"
          style={{ width: "100%", background: "#2c2c2c", border: "1px solid #444", color: "#e0e0e0", justifyContent: "space-between" }}
        >
          <span>カード図鑑から探す</span>
          <span>{isLibraryOpen ? "▲" : "▼"}</span>
        </button>

        {isLibraryOpen && (
          <div style={{ marginTop: "15px", animation: "fadeIn 0.3s" }}>
            <CardLibrary 
              library={library} 
              onAddToDeck={addToDeck} 
              onAddToSuper={addToSuper}
              onAddToGr={addToGr}
              onDelete={handleDeleteCard} 
              onUpdate={handleUpdateCard} 
              existingTags={allExistingTags} 
            />
          </div>
        )}
      </div>

      {/* インポートモーダル */}
      {isImportOpen && (
        <div style={{ position: "fixed", top: 0, left: 0, width: "100%", height: "100%", background: "rgba(0,0,0,0.8)", zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center", padding: "20px" }}>
          <div className="card-box" style={{ width: "100%", maxWidth: "500px", background: "#1e1e1e" }}>
            <h3 style={{ marginBottom: "15px" }}>デッキテキスト読み込み</h3>
            <p style={{ fontSize: "0.8rem", color: "#aaa", marginBottom: "10px" }}>
              「4 x カード名」のような形式で入力してください。<br/>
              「超次元ゾーン」「GRゾーン」という行を入れると、以降のカードはそれぞれのゾーンに追加されます。
            </p>
            <textarea 
              className="input-field" 
              style={{ width: "100%", height: "200px", fontFamily: "monospace", fontSize: "0.9rem", marginBottom: "15px" }}
              placeholder={"4 x ジャシン帝\n4 x ...\n\n超次元ゾーン\n2 x ..."}
              value={importText}
              onChange={e => setImportText(e.target.value)}
            />
            <div style={{ display: "flex", gap: "10px" }}>
              <button className="btn btn-primary" onClick={importFromText} style={{ flex: 1 }}>読み込む</button>
              <button className="btn btn-outline" onClick={() => setIsImportOpen(false)} style={{ flex: 1 }}>キャンセル</button>
            </div>
          </div>
        </div>
      )}

      <style>{`@keyframes fadeIn { from { opacity: 0; transform: translateY(-10px); } to { opacity: 1; transform: translateY(0); } }`}</style>
    </div>
  );
}
