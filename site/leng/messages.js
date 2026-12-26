// The two letters, both invented. `put` is what goes in the note when Leng finds that line missing.
// `known` is Leng's recorded answer to the note the page starts with (test/results: page.json, page-en.json, tea-en-english.json), so that opening the page asks no AI.
export const letters = [
  {
    id: "restaurant",
    from: { en: "A small restaurant in the Japanese countryside", th: "ร้านอาหารเล็กๆ ในชนบทญี่ปุ่น" },
    lines: [
      { ja: "お世話になっております。" },
      { ja: "夏メニューの写真を、添付の新しいものに差し替えてください。", en: "Please swap the summer menu photo for the new one attached.", th: "เปลี่ยนรูปเมนูหน้าร้อนเป็นรูปใหม่ที่แนบมา", put: { en: "Swap the summer menu photo (attached)", th: "เปลี่ยนรูปเมนูหน้าร้อนตามไฟล์แนบ" } },
      { ja: "お知らせを1件追加してください。文章は添付のとおりです。", en: "Please add one news item. The text is attached.", th: "เพิ่มข่าวหนึ่งข่าว ข้อความตามที่แนบ", put: { en: "Add 1 news item, text attached", th: "เพิ่มข่าว 1 ข่าว ข้อความตามไฟล์แนบ" } },
      { ja: "公開は明日の18時にお願いします。", en: "Please publish it tomorrow at 18:00.", th: "ขึ้นเว็บพรุ่งนี้ 18:00", why: { en: "18:00 in which country? In Bangkok that is 16:00. The team could be two hours late.", th: "18:00 ของประเทศไหน? ที่ไทยคือ 16:00 ทีมอาจขึ้นช้าไปสองชั่วโมง" }, put: { en: "Live tomorrow 16:00 Bangkok (18:00 Japan)", th: "ขึ้นเว็บพรุ่งนี้ 16:00 ไทย (18:00 ญี่ปุ่น)" }, instead: /18[:.]00|6\s*pm/i },
      { ja: "価格表は変更しないでください。", en: "Please do not change the price table.", th: "ห้ามแก้ตารางราคา", put: { en: "Do not touch the price table", th: "ห้ามแก้ตารางราคา" } },
      { ja: "公開前に、確認用のページを見せていただけますでしょうか。", en: "Could you show us a test page before it goes live?", th: "ขอดูหน้าทดสอบก่อนขึ้นจริง", put: { en: "Send the client a test page first", th: "ส่งหน้าทดสอบให้ลูกค้าดูก่อนขึ้น" } },
      { ja: "どうぞよろしくお願いいたします。" },
    ],
    note: {
      en: "Swap the summer menu photo (file attached)\nAdd 1 news item, text attached\nLive tomorrow 18:00",
      th: "เปลี่ยนรูปเมนูหน้าร้อนเป็นรูปใหม่ (ไฟล์แนบ)\nเพิ่มข่าว 1 อัน ข้อความตามไฟล์แนบ\nขึ้นเว็บพรุ่งนี้ 18:00",
    },
    known: { en: { 4: "different", 5: "missing", 6: "missing" }, th: { 4: "different", 5: "missing", 6: "missing" } },
  },
  {
    id: "tea",
    from: { en: "A tea shop in Japan", th: "ร้านชาในญี่ปุ่น" },
    lines: [
      { ja: "平素よりお世話になっております。" },
      { ja: "煎茶2商品の表示について、修正をお願いいたします。" },
      { ja: "深蒸し煎茶は完売しましたので、「売り切れ」の表示に変更してください。", en: "The deep-steamed sencha is sold out. Please show it as “売り切れ”.", th: "ชานึ่งนาน (深蒸し) หมดแล้ว ให้ขึ้นว่า 「売り切れ」", put: { en: "Deep-steamed sencha: show 「売り切れ」", th: "ชา 深蒸し ขึ้นว่า 「売り切れ」" } },
      { ja: "浅蒸し煎茶は、内容量が100gから80gに変わりますので、表記を修正してください。", en: "The light-steamed sencha goes from 100 g to 80 g. Please correct it.", th: "ชานึ่งสั้น (浅蒸し) จาก 100g เป็น 80g ช่วยแก้ตัวเลข", put: { en: "Light-steamed sencha: 100 g becomes 80 g", th: "ชา 浅蒸し แก้ 100g เป็น 80g" } },
      { ja: "浅蒸し煎茶の価格は1,200円のまま、変更しないでください。", en: "The light-steamed sencha stays at 1,200 yen. Do not change it.", th: "ชานึ่งสั้น (浅蒸し) ราคา 1,200 เยนเท่าเดิม ห้ามแก้", put: { en: "Light-steamed sencha: price stays 1,200 yen, do not change", th: "ชา 浅蒸し ราคา 1,200 เยนเท่าเดิม ห้ามแก้" } },
      { ja: "深蒸し煎茶の商品ページには、「次回入荷は5月中旬の予定です」と追記してください。", en: "On the deep-steamed sencha’s page, add “次回入荷は5月中旬の予定です” (back in mid-May).", why: { en: "The note puts this text on the other tea’s page." }, th: "หน้าของชานึ่งนาน (深蒸し) เพิ่มข้อความ 「次回入荷は5月中旬の予定です」", put: { en: "Deep-steamed sencha page: add 「次回入荷は5月中旬の予定です」", th: "หน้าชา 深蒸し เพิ่ม 「次回入荷は5月中旬の予定です」" } },
      { ja: "商品一覧ページでは、深蒸し煎茶を一番下に移動してください。", en: "On the product list, move the deep-steamed sencha to the bottom.", th: "หน้ารวมสินค้า ย้ายชานึ่งนาน (深蒸し) ไปล่างสุด", put: { en: "Product list: deep-steamed sencha to the bottom", th: "หน้ารวมสินค้า ย้าย 深蒸し ไปล่างสุด" } },
      { ja: "どちらの商品も、写真は変更しないでください。", en: "Do not change the photo of either tea.", th: "ห้ามเปลี่ยนรูปของชาทั้งสองตัว", put: { en: "Photos of both teas: do not change", th: "รูปชาทั้งสองตัวห้ามเปลี่ยน" } },
      { ja: "急なお願いで恐縮ですが、明日3月11日(木)の17時(日本時間)までにご対応をお願いできますでしょうか。", en: "Sorry for the rush: could it be done by tomorrow, Thursday 11 March, 17:00 Japan time?", th: "ขอโทษที่เร่ง ขอให้เสร็จภายในพรุ่งนี้ พฤ. 11 มี.ค. 17:00 เวลาญี่ปุ่น", put: { en: "Done by Thu 11 March 15:00 Bangkok", th: "เสร็จภายใน พฤ. 11 มี.ค. 15:00 ไทย" } },
      { ja: "作業が終わりましたら、完了のご連絡をお願いいたします。", en: "Please tell us when it is finished.", th: "เสร็จแล้วช่วยแจ้งด้วย", put: { en: "Tell the client when it is done", th: "เสร็จแล้วแจ้งลูกค้า" } },
      { ja: "よろしくお願い申し上げます。" },
    ],
    note: {
      en: "By Thu 11 March 15:00 Bangkok\nDeep-steamed sencha: show 「売り切れ」, move to the bottom of the product list, price stays 1,200 yen\nLight-steamed sencha: 100 g becomes 80 g, add 「次回入荷は5月中旬の予定です」 on the product page\nPhotos of both: do not change",
      th: "ภายใน พฤ. 11 มี.ค. 15:00 ไทย\n深蒸し煎茶 ขึ้นว่า「売り切れ」 ย้ายไปล่างสุดในหน้ารวมสินค้า ราคา 1,200 เยนห้ามแก้\n浅蒸し煎茶 แก้ 100g เป็น 80g แล้วเติมในหน้าสินค้า 「次回入荷は5月中旬の予定です」\nรูปของทั้งสองตัวห้ามเปลี่ยน",
    },
    known: { en: { 6: "different", 10: "missing" }, th: { 10: "missing" } },
    // The English note with both of those put right; the price still stands with the wrong tea.
    after: {
      en: "By Thu 11 March 15:00 Bangkok\nDeep-steamed sencha: show 「売り切れ」, move to the bottom of the product list, add 「次回入荷は5月中旬の予定です」 on the product page, price stays 1,200 yen\nLight-steamed sencha: 100 g becomes 80 g\nPhotos of both: do not change\nTell the client when it is done",
    },
    // What it let pass. English: line 5 five times out of five. Thai: line 5 five times, line 6 four times out of five.
    missed: {
      en: { 5: "The note gives this price to the other tea." },
      th: { 5: "บรีฟเอาข้อนี้ไปใส่ให้ชาอีกตัว", 6: "ข้อนี้ก็ด้วย ชาสองตัวสลับกัน" },
    },
    mended: {
      en: "By Thu 11 March 15:00 Bangkok\nDeep-steamed sencha: show 「売り切れ」, move to the bottom of the product list, add 「次回入荷は5月中旬の予定です」 on the product page\nLight-steamed sencha: 100 g becomes 80 g, price stays 1,200 yen\nPhotos of both: do not change\nTell the client when it is done",
      th: "ภายใน พฤ. 11 มี.ค. 15:00 ไทย\n深蒸し煎茶 ขึ้นว่า「売り切れ」 ย้ายไปล่างสุดในหน้ารวมสินค้า เติมในหน้าสินค้า 「次回入荷は5月中旬の予定です」\n浅蒸し煎茶 แก้ 100g เป็น 80g ราคา 1,200 เยนห้ามแก้\nรูปของทั้งสองตัวห้ามเปลี่ยน\nเสร็จแล้วแจ้งลูกค้า",
    },
  },
];
