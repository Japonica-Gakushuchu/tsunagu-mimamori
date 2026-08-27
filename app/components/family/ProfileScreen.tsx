import Image from "next/image";
import { familyProfileMock } from "../../data/family-profile.mock";
import { FamilyScreenShell } from "./FamilyChrome";

export function ProfileScreen() {
  const profile = familyProfileMock;
  const person = profile.care_recipient;

  return (
    <FamilyScreenShell
      active="profile"
      eyebrow="PROFILE"
      title="プロフィール"
      description="AIがその人らしい会話をするための、家族と本人が共有した情報です。"
    >
      <section className="family-panel profile-hero">
        <Image className="profile-avatar" src="/mother-profile.jpg" width={68} height={68} alt="お母さんのプロフィール写真" priority unoptimized />
        <div><h2>{person.display_name}</h2><p>{person.age}歳・{person.gender_label}</p><small>家族との関係：{person.relationship_label}</small></div>
        <button type="button" className="soft-action-button"><span aria-hidden="true">✎</span> 編集</button>
      </section>

      <section className="family-panel profile-info-panel" aria-labelledby="profile-basic-title">
        <div className="panel-heading-row"><div><h2 id="profile-basic-title">基本情報</h2></div></div>
        <dl className="profile-info-list">
          <div><dt><span className="profile-info-icon profile-phone-icon" aria-hidden="true" />電話番号</dt><dd>{person.phone_number}</dd></div>
          <div><dt><span className="profile-info-icon profile-calendar-icon" aria-hidden="true" />生年月日</dt><dd>{person.birthday}</dd></div>
          <div><dt><span className="profile-info-icon profile-home-icon" aria-hidden="true" />居住地</dt><dd>{person.location}</dd></div>
        </dl>
      </section>

      <section className="family-panel interests-panel" aria-labelledby="interests-title">
        <div className="panel-heading-row"><div><h2 id="interests-title">好きなこと・よく話すこと</h2></div></div>
        <div className="interest-group"><ul>{[...profile.interests, ...profile.favorite_topics].map((item) => <li key={item}>{item}</li>)}</ul></div>
      </section>

      <section className="family-panel routine-panel" aria-labelledby="routine-title">
        <div className="panel-heading-row"><div><h2 id="routine-title">普段の生活</h2></div></div>
        <ul className="routine-list">{profile.routines.map((routine) => <li key={routine}><span aria-hidden="true">✓</span>{routine}</li>)}</ul>
      </section>

      <section className="family-panel memory-panel" aria-labelledby="memory-title">
        <div className="panel-heading-row"><div><h2 id="memory-title">AIが覚えていること</h2></div></div>
        <div className="shared-memory-block">
          <span>家族にも共有されているMemory</span>
          <ul>{profile.shared_memories.map((memory) => <li key={memory}>{memory}</li>)}</ul>
        </div>
        <div className="private-memory-row">
          <span className="lock-mark" aria-hidden="true" />
          <div><strong>AIだけが記憶している情報</strong><p>内容は家族には表示されません</p></div>
          <b>{profile.private_memory_count}件</b>
        </div>
        <p className="memory-privacy-note">本人が共有を許可していない内容は家族側には表示されません。</p>
      </section>
    </FamilyScreenShell>
  );
}
