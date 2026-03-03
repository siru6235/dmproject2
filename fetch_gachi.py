import requests
from bs4 import BeautifulSoup
import sys
import json
import re

def parse_gachi(url):
    try:
        headers = {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36"
        }
        res = requests.get(url, headers=headers, timeout=10)
        res.raise_for_status()
        
        soup = BeautifulSoup(res.text, "html.parser")
        
        deck_data = {
            "main": [],
            "super": [],
            "gr": []
        }
        
        # ガチまとめのデッキレシピ詳細ページ (DECK MAKER連携)
        # 通常、メインデッキは .deck-recipe-detail__item などのクラスにある
        # または、記事形式の場合はテーブルやリストになっている
        
        # 1. DECK MAKER 詳細ページ形式の解析
        items = soup.select(".deck-recipe-detail__item")
        if not items:
            # 2. 記事内テーブル形式 (古い形式やコラムなど)
            # とりあえず名前っぽいものと枚数っぽいものを探す
            pass

        # 暫定：多くのガチまとめ記事で見られる .card-name / .name と .card-count / .count を探す
        # メインデッキセクションを特定する (通常最初に出てくるリスト)
        
        # より汎用的な抽出を試みる
        # カード名が入っていそうな要素を全探索
        # ガチまとめ特有の構造: <div class="name">カード名</div> <div class="count">4</div>
        card_items = soup.find_all(class_=re.compile(r"(card-item|recipe-item)"))
        
        if not card_items:
            # 別の構造を探す
            card_names = soup.find_all(class_=re.compile(r"(card-name|name)"))
            card_counts = soup.find_all(class_=re.compile(r"(card-count|count|num)"))
            
            for name_el, count_el in zip(card_names, card_counts):
                name = name_el.get_text(strip=True)
                count_text = count_el.get_text(strip=True)
                # 枚数から数字だけ抽出
                count_match = re.search(r"\d+", count_text)
                count = int(count_match.group()) if count_match else 1
                
                if name and count:
                    deck_data["main"].append({"name": name, "count": count})
        else:
            for item in card_items:
                name_el = item.find(class_=re.compile(r"(name|card-name)"))
                count_el = item.find(class_=re.compile(r"(count|num|card-count)"))
                
                if name_el and count_el:
                    name = name_el.get_text(strip=True)
                    count_text = count_el.get_text(strip=True)
                    count_match = re.search(r"\d+", count_text)
                    count = int(count_match.group()) if count_match else 1
                    deck_data["main"].append({"name": name, "count": count})

        # 重複削除やメイン40枚制限の考慮は呼び出し側で行う
        return deck_data

    except Exception as e:
        return {"error": str(e)}

if __name__ == "__main__":
    if len(sys.argv) < 2:
        print(json.dumps({"error": "No URL provided"}))
        sys.exit(1)
    
    target_url = sys.argv[1]
    result = parse_gachi(target_url)
    print(json.dumps(result, ensure_ascii=False))
