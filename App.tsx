import React, { useEffect, useState } from "react";

type Member = { name: string; archived?: boolean };
type Trip = { id: string; title: string; startDate: string; endDate?: string; note?: string };
type RecordItem = { id: string; member: string; tripId?: string | null; date: string; amount: number; memo: string };

const STORAGE_KEY = "travel_savings_v3";
const ADMIN_PASSWORD = "admin123";

function toDatetimeLocalInput(value: string) {
  // Try to parse existing stored date (locale string or ISO)
  const d = new Date(value);
  if (isNaN(d.getTime())) {
    const now = new Date();
    return now.toISOString().slice(0, 16);
  }
  const pad = (n: number) => String(n).padStart(2, "0");
  const y = d.getFullYear();
  const m = pad(d.getMonth() + 1);
  const dd = pad(d.getDate());
  const hh = pad(d.getHours());
  const mm = pad(d.getMinutes());
  return `${y}-${m}-${dd}T${hh}:${mm}`;
}

export default function App(): JSX.Element {
  const [isAdmin, setIsAdmin] = useState(false);
  const [pwInput, setPwInput] = useState("");
  const [members, setMembers] = useState<Member[]>([]);
  const [trips, setTrips] = useState<Trip[]>([]);
  const [records, setRecords] = useState<RecordItem[]>([]);
  const [newMemberName, setNewMemberName] = useState("");
  const [selectedMember, setSelectedMember] = useState("");
  const [amountChoice, setAmountChoice] = useState<"" | "5000" | "10000" | "other">("");
  const [customAmount, setCustomAmount] = useState<number | "">("");
  const [memoInput, setMemoInput] = useState("");
  const [selectedTripForRecord, setSelectedTripForRecord] = useState<string | "">("");
  const [newTripTitle, setNewTripTitle] = useState("");
  const [newTripStart, setNewTripStart] = useState("");
  const [newTripEnd, setNewTripEnd] = useState("");
  const [newTripNote, setNewTripNote] = useState("");

  // --- 編集モーダル用 state ---
  const [editingRecordId, setEditingRecordId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<{ date: string; amount: number | ""; memo: string }>({
    date: "",
    amount: "",
    memo: "",
  });

  useEffect(() => {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      setMembers(parsed.members || []);
      setTrips(parsed.trips || []);
      setRecords(parsed.records || []);
    } else {
      setMembers([{ name: "太郎" }]);
      setTrips([{ id: "1", title: "沖縄旅行", startDate: "2025-12-20", endDate: "2025-12-27", note: "夏休み" }]);
    }
  }, []);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ members, trips, records }));
  }, [members, trips, records]);

  const visibleMembers = members.filter((m) => !m.archived);
  const memberTotal = (name: string) =>
    records.filter((r) => r.member === name).reduce((s, r) => s + Number(r.amount || 0), 0);
  const totalAll = () => records.reduce((s, r) => s + Number(r.amount || 0), 0);

  const tryLogin = () => {
    if (pwInput === ADMIN_PASSWORD) {
      setIsAdmin(true);
      setPwInput("");
      alert("管理者モードになりました");
    } else alert("パスワードが違います");
  };
  const logout = () => setIsAdmin(false);

  const addMember = () => {
    const name = newMemberName.trim();
    if (!name) return alert("メンバー名を入力してください");
    if (members.some((m) => m.name === name && !m.archived)) return alert("同名のメンバーが存在します");
    const archived = members.find((m) => m.name === name && m.archived);
    if (archived) setMembers(members.map((m) => (m.name === name ? { ...m, archived: false } : m)));
    else setMembers([...members, { name }]);
    setNewMemberName("");
  };

  const archiveMember = (name: string) => {
    if (!confirm(`${name} を削除しますか？（履歴は保持されます）`)) return;
    setMembers(members.map((m) => (m.name === name ? { ...m, archived: true } : m)));
  };

  const addTrip = () => {
    if (!newTripTitle.trim() || !newTripStart.trim()) return alert("旅行名と開始日を入力してください");
    const id = String(Date.now());
    setTrips([
      ...trips,
      { id, title: newTripTitle, startDate: newTripStart, endDate: newTripEnd || undefined, note: newTripNote || undefined },
    ]);
    setNewTripTitle("");
    setNewTripStart("");
    setNewTripEnd("");
    setNewTripNote("");
  };

  const editTrip = (id: string) => {
    const t = trips.find((x) => x.id === id);
    if (!t) return;
    const title = prompt("旅行名を編集", t.title) ?? t.title;
    const start = prompt("開始日 (YYYY-MM-DD)", t.startDate) ?? t.startDate;
    const end = prompt("終了日 (YYYY-MM-DD または空)", t.endDate || "") ?? t.endDate;
    const note = prompt("メモ", t.note ?? "") ?? t.note;
    setTrips(trips.map((tr) => (tr.id === id ? { ...tr, title, startDate: start, endDate: end || undefined, note: note || undefined } : tr)));
  };

  const deleteTrip = (id: string) => {
    if (!confirm("旅行予定を削除しますか？")) return;
    setTrips(trips.filter((t) => t.id !== id));
  };

  const addRecord = () => {
    if (!isAdmin) return alert("積立登録は管理者のみです");
    if (!selectedMember) return alert("メンバーを選択してください");
    let amount = amountChoice === "other" ? Number(customAmount) : Number(amountChoice);
    if (!amount) return alert("金額を選択してください");
    setRecords([
      ...records,
      {
        id: String(Date.now()),
        member: selectedMember,
        tripId: selectedTripForRecord || null,
        date: new Date().toLocaleString(),
        amount,
        memo: memoInput,
      },
    ]);
    setSelectedMember("");
    setAmountChoice("");
    setCustomAmount("");
    setMemoInput("");
    setSelectedTripForRecord("");
  };

  const deleteRecord = (id: string) => {
    if (!isAdmin) return alert("削除は管理者のみ可能です");
    if (!confirm("履歴を削除しますか？")) return;
    setRecords(records.filter((r) => r.id !== id));
  };

  // --- 新：編集モーダルを開く（管理者専用） ---
  const openEditModal = (id: string) => {
    if (!isAdmin) return alert("編集は管理者のみ可能です");
    const rec = records.find((r) => r.id === id);
    if (!rec) return;
    setEditingRecordId(id);
    setEditForm({ date: toDatetimeLocalInput(rec.date), amount: rec.amount, memo: rec.memo });
  };

  const closeEditModal = () => {
    setEditingRecordId(null);
    setEditForm({ date: "", amount: "", memo: "" });
  };

  const saveEdit = () => {
    if (!editingRecordId) return;
    const amt = Number(editForm.amount);
    if (isNaN(amt) || amt <= 0) return alert("金額は正の数を入力してください");
    // convert datetime-local back to display string if possible
    const newDateDisplay = editForm.date ? new Date(editForm.date).toLocaleString() : undefined;
    setRecords((prev) =>
      prev.map((r) =>
        r.id === editingRecordId ? { ...r, date: newDateDisplay ?? r.date, amount: amt, memo: editForm.memo } : r
      )
    );
    closeEditModal();
  };

  // --- 新：行内でメモだけ編集（一般ユーザーも可） ---
  const updateRecordMemo = (id: string, memo: string) => {
    setRecords((prev) => prev.map((r) => (r.id === id ? { ...r, memo } : r)));
  };

  const formatTrip = (t?: Trip) => (t ? (t.endDate ? `${t.startDate}〜${t.endDate}` : t.startDate) : "");

  const container = { fontFamily: "system-ui, 'Noto Sans JP'", padding: 16, background: "#fffaf0", minHeight: "100vh" } as const;
  const card = { background: "white", padding: 12, borderRadius: 12, boxShadow: "0 6px 18px rgba(0,0,0,0.06)", marginBottom: 12 } as const;
  const input = { padding: 8, borderRadius: 8, border: "1px solid #ddd" } as const;
  const btn = (bg = "#2b90d9") => ({ padding: "6px 10px", borderRadius: 8, background: bg, color: "white", border: "none" } as const);

  return (
    <div style={container}>
      <div style={{ maxWidth: 960, margin: "0 auto" }}>
        <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
          <h1 style={{ margin: 0, fontSize: 22 }}>✈️ 旅行積立</h1>
          {!isAdmin ? (
            <div>
              <input
                type="password"
                placeholder="管理者パスワード"
                value={pwInput}
                onChange={(e) => setPwInput(e.target.value)}
                style={{ ...input, marginRight: 8 }}
              />
              <button onClick={tryLogin} style={btn("#b91c1c")}>
                ログイン
              </button>
            </div>
          ) : (
            <button onClick={logout} style={btn("#15803d")}>
              ログアウト
            </button>
          )}
        </header>

        <main style={{ display: "grid", gap: 12 }}>
          {/* 🔹 一般モードの最上部に旅行予定一覧 */}
          <section style={card}>
            <h2>🗺️ 旅行予定一覧</h2>
            {trips.length === 0 ? <div>予定はまだありません</div> : (
              <ul style={{ listStyle: "none", padding: 0 }}>
                {trips.map((t) => (
                  <li key={t.id} style={{ padding: 10, marginBottom: 8, background: "#f9fafb", borderRadius: 8 }}>
                    <div>
                      <b>{t.title}</b><br />
                      <span>{formatTrip(t)}</span><br />
                      {t.note && <small>{t.note}</small>}
                    </div>
                    {isAdmin && (
                      <div style={{ marginTop: 6 }}>
                        <button onClick={() => editTrip(t.id)} style={btn("#f59e0b")}>編集</button>{" "}
                        <button onClick={() => deleteTrip(t.id)} style={btn("#ef4444")}>削除</button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* 🔹 管理モード：旅行予定 → メンバー管理 */}
          {isAdmin && (
            <section style={card}>
              <h2>📅 旅行予定（管理）</h2>
              <div style={{ display: "flex", gap: 8 }}>
                <input placeholder="旅行名" value={newTripTitle} onChange={(e) => setNewTripTitle(e.target.value)} style={{ ...input, flex: 1 }} />
                <input type="date" value={newTripStart} onChange={(e) => setNewTripStart(e.target.value)} style={input} />
                <input type="date" value={newTripEnd} onChange={(e) => setNewTripEnd(e.target.value)} style={input} />
              </div>
              <input placeholder="メモ" value={newTripNote} onChange={(e) => setNewTripNote(e.target.value)} style={{ ...input, width: "100%", marginTop: 8 }} />
              <button onClick={addTrip} style={{ ...btn("#0ea5a4"), marginTop: 8 }}>旅行を追加</button>

              <hr style={{ margin: "16px 0" }} />

              <h2>👥 メンバー管理（管理者）</h2>
              <div style={{ display: "flex", gap: 8 }}>
                <input placeholder="新しいメンバー名" value={newMemberName} onChange={(e) => setNewMemberName(e.target.value)} style={{ ...input, flex: 1 }} />
                <button onClick={addMember} style={btn("#059669")}>追加</button>
              </div>
              <ul style={{ listStyle: "none", padding: 0, marginTop: 8 }}>
                {visibleMembers.map((m) => (
                  <li key={m.name}>
                    {m.name}{" "}
                    <button onClick={() => archiveMember(m.name)} style={btn("#f87171")}>削除</button>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* 💰 積立管理 */}
          <section style={card}>
            <h2>💰 積立管理</h2>
            {isAdmin ? (
              <>
                <div style={{ display: "flex", gap: 8 }}>
                  <select value={selectedMember} onChange={(e) => setSelectedMember(e.target.value)} style={input}>
                    <option value="">メンバーを選択</option>
                    {visibleMembers.map((m) => <option key={m.name}>{m.name}</option>)}
                  </select>
                  <select value={amountChoice} onChange={(e) => setAmountChoice(e.target.value as any)} style={input}>
                    <option value="">金額選択</option>
                    <option value="5000">5,000円</option>
                    <option value="10000">10,000円</option>
                    <option value="other">自由入力</option>
                  </select>
                  {amountChoice === "other" && (
                    <input type="number" value={customAmount} onChange={(e) => setCustomAmount(Number(e.target.value))} style={input} placeholder="金額を入力" />
                  )}
                </div>

                <select value={selectedTripForRecord} onChange={(e) => setSelectedTripForRecord(e.target.value)} style={{ ...input, width: "100%", marginTop: 8 }}>
                  <option value="">旅行を選択（任意）</option>
                  {trips.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
                </select>

                <textarea value={memoInput} onChange={(e) => setMemoInput(e.target.value)} placeholder="メモを入力" style={{ ...input, width: "100%", marginTop: 8 }} />
                <button onClick={addRecord} style={{ ...btn("#2563eb"), marginTop: 8 }}>登録する</button>
              </>
            ) : (
              <>
                <p>メモを追加できます。</p>
                <textarea value={memoInput} onChange={(e) => setMemoInput(e.target.value)} placeholder="メモを入力" style={{ ...input, width: "100%" }} />
              </>
            )}
          </section>

          {/* 📊 積立状況 */}
          <section style={card}>
            <h2>📊 積立状況</h2>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr style={{ background: "#f3f4f6" }}>
                  <th style={{ padding: 6 }}>メンバー</th>
                  <th>合計</th>
                </tr>
              </thead>
              <tbody>
                {visibleMembers.map((m) => (
                  <tr key={m.name}>
                    <td style={{ padding: 6 }}>{m.name}</td>
                    <td>{memberTotal(m.name).toLocaleString()} 円</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p style={{ textAlign: "right", fontWeight: "bold" }}>総計：{totalAll().toLocaleString()} 円</p>
          </section>

          {/* 📜 積立履歴 */}
          <section style={card}>
            <h2>📜 積立履歴</h2>
            {records.length === 0 ? (
              <div>履歴はまだありません</div>
            ) : (
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr style={{ background: "#f3f4f6" }}>
                    <th>日付</th>
                    <th>メンバー</th>
                    <th>金額</th>
                    <th>メモ</th>
                    {isAdmin && <th>操作</th>}
                  </tr>
                </thead>
                <tbody>
                  {records.map((r) => (
                    <tr key={r.id}>
                      <td>{r.date}</td>
                      <td>{r.member}</td>
                      <td>{r.amount.toLocaleString()}円</td>
                      <td>
                        {/* 一般ユーザーでもメモだけ直接編集可能（変更は即保存） */}
                        <input
                          value={r.memo}
                          onChange={(e) => updateRecordMemo(r.id, e.target.value)}
                          style={{ width: "100%", padding: 6, borderRadius: 6, border: "1px solid #ddd" }}
                        />
                      </td>
                      {isAdmin && (
                        <td>
                          <button onClick={() => openEditModal(r.id)} style={btn("#f59e0b")}>編集</button>{" "}
                          <button onClick={() => deleteRecord(r.id)} style={btn("#ef4444")}>削除</button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        </main>
      </div>

      {/* --- 編集モーダル（管理者のみ） --- */}
      {editingRecordId && (
        <div
          role="dialog"
          aria-modal="true"
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.35)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 9999,
          }}
        >
          <div style={{ width: 520, maxWidth: "95%", background: "white", padding: 16, borderRadius: 10 }}>
            <h3 style={{ marginTop: 0 }}>履歴を編集</h3>

            <label style={{ display: "block", marginBottom: 8 }}>
              日付（カレンダーで選択・時刻も可）：
              <input
                type="datetime-local"
                value={editForm.date}
                onChange={(e) => setEditForm({ ...editForm, date: e.target.value })}
                style={{ ...input, width: "100%", marginTop: 6 }}
              />
            </label>

            <label style={{ display: "block", marginBottom: 8 }}>
              金額（円）：
              <input
                type="number"
                value={editForm.amount === "" ? "" : String(editForm.amount)}
                onChange={(e) => setEditForm({ ...editForm, amount: e.target.value === "" ? "" : Number(e.target.value) })}
                style={{ ...input, width: "100%", marginTop: 6 }}
              />
            </label>

            <label style={{ display: "block", marginBottom: 12 }}>
              メモ：
              <input
                type="text"
                value={editForm.memo}
                onChange={(e) => setEditForm({ ...editForm, memo: e.target.value })}
                style={{ ...input, width: "100%", marginTop: 6 }}
              />
            </label>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
              <button onClick={closeEditModal} style={{ ...btn("#94a3b8") }}>キャンセル</button>
              <button onClick={saveEdit} style={{ ...btn("#059669") }}>保存</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
