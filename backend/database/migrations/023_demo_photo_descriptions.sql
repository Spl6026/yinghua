-- 僅更新相同原型、同一張圖且仍保有原始說明的示範資料。
-- @statement
UPDATE attractions
SET external_image_alt = '示意照片：室內餐廳的桌椅與吧台',
    image_alt = CASE WHEN media_id IS NULL AND image_alt = '東門市場' THEN NULL ELSE image_alt END
WHERE prototype_id = 2
  AND external_image_url = 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=900&q=80'
  AND external_image_alt = '東門市場';
-- @statement
UPDATE attractions
SET external_image_alt = '示意照片：商店內陳列衣物的貨架',
    image_alt = CASE WHEN media_id IS NULL AND image_alt = '或者工藝櫥窗' THEN NULL ELSE image_alt END
WHERE prototype_id = 3
  AND external_image_url = 'https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=900&q=80'
  AND external_image_alt = '或者工藝櫥窗';
-- @statement
UPDATE attractions
SET external_image_alt = '示意照片：草地與遠方的岩壁',
    image_alt = CASE WHEN media_id IS NULL AND image_alt = '新竹公園・麗池' THEN NULL ELSE image_alt END
WHERE prototype_id = 4
  AND external_image_url = 'https://images.unsplash.com/photo-1472396961693-142e6e269027?auto=format&fit=crop&w=900&q=80'
  AND external_image_alt = '新竹公園・麗池';
-- @statement
UPDATE attractions
SET external_image_alt = '示意照片：窗邊的咖啡桌與座椅',
    image_alt = CASE WHEN media_id IS NULL AND image_alt = '或者咖啡' THEN NULL ELSE image_alt END
WHERE prototype_id = 5
  AND external_image_url = 'https://images.unsplash.com/photo-1445116572660-236099ec97a0?auto=format&fit=crop&w=900&q=80'
  AND external_image_alt = '或者咖啡';
-- @statement
UPDATE attractions
SET external_image_alt = '示意照片：桌面上的淡色花瓶與花枝',
    image_alt = CASE WHEN media_id IS NULL AND image_alt = '山房選物所' THEN NULL ELSE image_alt END
WHERE prototype_id = 6
  AND external_image_url = 'https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?auto=format&fit=crop&w=900&q=80'
  AND external_image_alt = '山房選物所';
-- @statement
UPDATE films
SET poster_alt = '示意照片：海面上的波浪'
WHERE prototype_id = 0
  AND poster_url = 'https://images.unsplash.com/photo-1518837695005-2083093ee35b?auto=format&fit=crop&w=1000&q=80'
  AND poster_alt = '島嶼的慢鏡頭電影海報';
-- @statement
UPDATE films
SET poster_alt = '示意照片：霓虹燈照亮夜間街道'
WHERE prototype_id = 1
  AND poster_url = 'https://images.unsplash.com/photo-1519608487953-e999c86e7455?auto=format&fit=crop&w=1000&q=80'
  AND poster_alt = '窗邊的星期天電影海報';
-- @statement
UPDATE films
SET poster_alt = '示意照片：晨光下的草地與遠山'
WHERE prototype_id = 2
  AND poster_url = 'https://images.unsplash.com/photo-1470252649378-9c29740c9fa8?auto=format&fit=crop&w=1000&q=80'
  AND poster_alt = '風從城裡來電影海報';
-- @statement
UPDATE films
SET poster_alt = '示意照片：放映機投出一道光束'
WHERE prototype_id = 3
  AND poster_url = 'https://images.unsplash.com/photo-1478720568477-152d9b164e26?auto=format&fit=crop&w=1000&q=80'
  AND poster_alt = '光的形狀電影海報';
-- @statement
UPDATE news_posts
SET cover_alt = '示意照片：室內餐廳的桌椅與吧台'
WHERE prototype_id = 0
  AND cover_url = 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=900&q=80'
  AND cover_alt = '風城慢慢市集｜老城散步日相關照片';
-- @statement
UPDATE news_posts
SET cover_alt = '示意照片：畫筆和鮮豔顏料'
WHERE prototype_id = 1
  AND cover_url = 'https://images.unsplash.com/photo-1513364776144-60967b0f800f?auto=format&fit=crop&w=1100&q=85'
  AND cover_alt = '在城市裡收集光｜街拍小展相關照片';
-- @statement
UPDATE news_posts
SET cover_alt = '示意照片：觀眾舉手歡呼'
WHERE prototype_id = 2
  AND cover_url = 'https://images.unsplash.com/photo-1501386761578-eac5c94b800a?auto=format&fit=crop&w=1100&q=85'
  AND cover_alt = '風的聲音｜午後草地音樂會相關照片';
-- @statement
UPDATE news_posts
SET cover_alt = '示意照片：霓虹燈照亮夜間街道'
WHERE prototype_id = 3
  AND cover_url = 'https://images.unsplash.com/photo-1519608487953-e999c86e7455?auto=format&fit=crop&w=1100&q=85'
  AND cover_alt = '舊城街區步行環境改善公告相關照片';
-- @statement
UPDATE offers
SET cover_alt = '示意照片：商店內陳列衣物的貨架'
WHERE prototype_id = 101
  AND cover_url = 'https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=900&q=80'
  AND cover_alt = '或者工藝櫥窗優惠圖片';
-- @statement
UPDATE offers
SET cover_alt = '示意照片：桌面上的淡色花瓶與花枝'
WHERE prototype_id = 102
  AND cover_url = 'https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?auto=format&fit=crop&w=900&q=80'
  AND cover_alt = '山房選物所優惠圖片';
-- @statement
UPDATE offers
SET cover_alt = '示意照片：窗邊的咖啡桌與座椅'
WHERE prototype_id = 103
  AND cover_url = 'https://images.unsplash.com/photo-1445116572660-236099ec97a0?auto=format&fit=crop&w=900&q=80'
  AND cover_alt = '或者咖啡優惠圖片';
