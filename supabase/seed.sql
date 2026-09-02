begin;

insert into public.elderly_user (id, name)
values ('00000000-0000-4000-8000-000000000001', 'お母さん')
on conflict (id) do update set name = excluded.name;

insert into public.family (id, display_name)
values ('00000000-0000-4000-8000-000000000010', 'デモ家族')
on conflict (id) do update set display_name = excluded.display_name;

insert into public.person (id, family_id, elderly_user_id, display_name)
values (
  '00000000-0000-4000-8000-000000000011',
  '00000000-0000-4000-8000-000000000010',
  '00000000-0000-4000-8000-000000000001',
  'お母さん'
)
on conflict (id) do update set
  family_id = excluded.family_id,
  elderly_user_id = excluded.elderly_user_id,
  display_name = excluded.display_name;

update public.person
set
  full_name = '山田 和子',
  relationship_label = '母',
  birth_date = date '1953-05-10',
  gender_label = '女性',
  phone_number = '090-1234-5678',
  location = '東京都世田谷区',
  interests = array['家庭菜園', '演歌', '散歩'],
  favorite_topics = array['孫の話', '料理番組'],
  routines = array[
    '火曜日はスーパーへ買い物に行く',
    '午前中に散歩へ出かける',
    '家庭菜園の話をよくする'
  ],
  shared_memories = array['家庭菜園が好き', '孫の大学生活を気にしている'],
  private_memory_count = 3,
  updated_at = now()
where id = '00000000-0000-4000-8000-000000000011';

insert into public.conversation (
  id,
  elderly_user_id,
  started_at,
  ended_at,
  summary
)
values (
  '00000000-0000-4000-8000-000000000002',
  '00000000-0000-4000-8000-000000000001',
  now() - interval '10 minutes',
  now() - interval '5 minutes',
  '食事と睡眠は普段通りで、午前中に近所へ買い物に出かけたと話していました。落ち着いた様子で会話していました。'
)
on conflict (id) do update set
  started_at = excluded.started_at,
  ended_at = excluded.ended_at,
  summary = excluded.summary;

insert into public.daily_state (
  id,
  elderly_user_id,
  conversation_id,
  observed_at,
  overall_status,
  meal_status,
  sleep_status,
  outing_status,
  mood_status,
  activity_status,
  physical_condition_status,
  ai_insight,
  family_summary
)
values (
  '00000000-0000-4000-8000-000000000003',
  '00000000-0000-4000-8000-000000000001',
  '00000000-0000-4000-8000-000000000002',
  now(),
  'normal',
  '朝食・昼食ともに普段通り',
  '昨夜はよく眠れたとのこと',
  '午前中に近所へ買い物',
  '落ち着いていて会話も普段通り',
  '庭の手入れなど普段通り活動している',
  '体調は普段通りとのこと',
  '今日は普段通りの様子です。午前中に買い物へ出かけたと話していました。',
  '食事・睡眠・外出とも大きな変化はありませんでした。'
)
on conflict (id) do update set
  conversation_id = excluded.conversation_id,
  observed_at = excluded.observed_at,
  overall_status = excluded.overall_status,
  meal_status = excluded.meal_status,
  sleep_status = excluded.sleep_status,
  outing_status = excluded.outing_status,
  mood_status = excluded.mood_status,
  activity_status = excluded.activity_status,
  physical_condition_status = excluded.physical_condition_status,
  ai_insight = excluded.ai_insight,
  family_summary = excluded.family_summary;

insert into public.observation (
  source_event_id,
  family_id,
  person_id,
  conversation_id,
  category,
  source,
  summary,
  observed_at
)
values
  (
    'seed-meal-20260901',
    '00000000-0000-4000-8000-000000000010',
    '00000000-0000-4000-8000-000000000011',
    '00000000-0000-4000-8000-000000000002',
    'meal',
    'self_reported',
    '朝食・昼食ともに普段通り',
    now()
  ),
  (
    'seed-sleep-20260901',
    '00000000-0000-4000-8000-000000000010',
    '00000000-0000-4000-8000-000000000011',
    '00000000-0000-4000-8000-000000000002',
    'sleep',
    'self_reported',
    '昨夜はよく眠れたとのこと',
    now()
  ),
  (
    'seed-outing-20260901',
    '00000000-0000-4000-8000-000000000010',
    '00000000-0000-4000-8000-000000000011',
    '00000000-0000-4000-8000-000000000002',
    'outing',
    'self_reported',
    '午前中に近所へ買い物',
    now()
  ),
  (
    'seed-mood-20260901',
    '00000000-0000-4000-8000-000000000010',
    '00000000-0000-4000-8000-000000000011',
    '00000000-0000-4000-8000-000000000002',
    'mood',
    'ai_observation',
    '落ち着いていて会話も普段通り',
    now()
  )
on conflict (source_event_id) do update set
  family_id = excluded.family_id,
  person_id = excluded.person_id,
  conversation_id = excluded.conversation_id,
  category = excluded.category,
  source = excluded.source,
  summary = excluded.summary,
  observed_at = excluded.observed_at,
  updated_at = now();

commit;
