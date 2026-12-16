import { router } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Pressable, Switch, Text, View } from 'react-native';
import { SNAPSPOTTER_INSTAGRAM, openInstagram } from '../../src/lib/contact';
import { Avatar, Badge, Button, PremiumTick, Card, Field, ListItem, Muted, Row, Screen, Section } from '../../src/components/ui';
import { useStore } from '../../src/store/AppStore';
import { colors, font, spacing } from '../../src/theme';
import { t } from '../../src/i18n';
import { LanguageSwitch } from '../../src/components/LanguageSwitch';
import * as Application from 'expo-application';
import { applyUpdateNow, versionLabel } from '../../src/lib/otaUpdate';

export default function Account() {
  const store = useStore();

  const { user, requests, conversations, photographer, studio, creator, myLocations, isAdmin } = store;
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ fullName: user?.fullName ?? '', email: user?.email ?? '', phone: user?.phone ?? '' });
  if (!user) return null;

  const has = (r: string) => user.roles.includes(r as never);
  const isPremium = (sub?: { plan: string; tier?: string | null }) => sub?.plan === 'paid' && (sub.tier === 'premium' || sub.tier === 'house');
  const sentInquiries = requests.filter((r) => r.direction === 'sent').length;

  return (
    <Screen>
      <Row style={{ marginBottom: spacing.lg }}>
        <Avatar size={64} uri={photographer?.avatar ?? creator?.avatar} name={user.fullName} />
        <View style={{ flex: 1 }}>
          {/* Owner (12 Dec 2026): the blue tick goes beside the Premium page's name (photographer, studio), not the person's own name. */}
          <Text style={font.h2}>{user.fullName}</Text>
          {[
            photographer && isPremium(photographer.subscription) ? photographer.displayName : null,
            studio && isPremium(studio.subscription) ? studio.name : null,
          ]
            .filter((n): n is string => !!n)
            .map((n) => (
              <Row key={n} style={{ gap: 4 }}>
                <Text style={font.label}>{n}</Text>
                <PremiumTick size={15} />
              </Row>
            ))}
          <Muted>{user.email}</Muted>
          <Muted>
            {user.countryCode} {user.phone}
          </Muted>
        </View>
      </Row>

      {editing ? (
        <Card>
          <Field label={t('tabs_account.full_name')} value={form.fullName} onChangeText={(t) => setForm({ ...form, fullName: t })} />
          <Field label={t('tabs_account.email')} value={form.email} autoCapitalize="none" onChangeText={(t) => setForm({ ...form, email: t })} />
          <Field label={t('tabs_account.phone_number')} value={form.phone} keyboardType="phone-pad" onChangeText={(t) => setForm({ ...form, phone: t })} />
          <Row>
            <Button title={t('tabs_account.cancel')} variant="secondary" style={{ flex: 1 }} onPress={() => setEditing(false)} />
            <Button
              title={t('tabs_account.save')}
              style={{ flex: 1 }}
              onPress={() => {
                store.updateUser(form);
                setEditing(false);
              }}
            />
          </Row>
        </Card>
      ) : (
        <Button title={t('tabs_account.edit_personal_details')} variant="secondary" icon="create-outline" onPress={() => setEditing(true)} />
      )}

      <Section title={t('tabs_account.add_a_role')}>
        <View style={{ gap: spacing.sm }}>
          {/* Owner's requests (9 Dec 2026): first on the Account screen, before everything else; these always stay here, so you can go in, come back and go in again. */}
          <Button
            title={has('photographer') ? t('tabs_account.my_photographer_page') : t('tabs_account.become_a_photographer')}
            variant="secondary"
            icon="camera-outline"
            onPress={() => { store.addRole('photographer'); router.push('/pro/photographer'); }}
          />
          <Button
            title={has('studio') ? t('tabs_account.my_studio_page') : t('tabs_account.list_a_studio')}
            variant="secondary"
            icon="business-outline"
            onPress={() => { store.addRole('studio'); router.push('/pro/studio'); }}
          />
          <Button
            title={t('tabs_account.add_a_location_2')}
            variant="secondary"
            icon="home-outline"
            onPress={() => { store.addRole('location_owner'); router.push('/location/new'); }}
          />
          {/* Owner (13 Dec 2026): agencies (ads, social media pages) get their own page. */}
          <Button
            title={has('agency') ? t('agency.my_page') : t('agency.become')}
            variant="secondary"
            icon="megaphone-outline"
            onPress={() => { store.addRole('agency'); router.push('/pro/agency'); }}
          />
          {/* Owner (16 Dec 2026): models (18+) get their own page. */}
          <Button
            title={has('model') ? t('model.my_page') : t('model.become')}
            variant="secondary"
            icon="person-outline"
            onPress={() => { store.addRole('model'); router.push('/pro/model'); }}
          />
          {/* Owner (11 Dec 2026): no separate boat button; boats/yachts are a type inside "Add a Location". */}
          <Button
            title={has('creator') ? t('tabs_account.my_creator_page') : t('tabs_account.create_a_creator_page')}
            variant="secondary"
            icon="sparkles-outline"
            onPress={() => { store.addRole('creator'); router.push('/pro/creator'); }}
          />
        </View>
      </Section>

      <Section title={t('tabs_account.activity')}>
        <ListItem icon="chatbubbles-outline" title={t('tabs_account.messages')} subtitle={t('tabs_account.conversations', { count: conversations.length })} onPress={() => router.push('/messages')} />
        <ListItem
          icon="chatbox-ellipses-outline"
          title={t('tabs_account.my_requests')}
          subtitle={sentInquiries ? t('tabs_account.open', { count: sentInquiries }) : t('tabs_account.bookings_and_offers')}
          onPress={() => router.push('/requests')}
        />
        <ListItem icon="bookmark-outline" title={t('tabs_account.saved')} onPress={() => router.push('/saved')} />
      </Section>

      {(has('photographer') || has('studio')) && (
        <Section title={t('tabs_account.professional')}>
          <ListItem icon="speedometer-outline" title={t('tabs_account.professional_dashboard')} onPress={() => router.push('/pro/dashboard')} />
          <ListItem
            icon={store.verification.status === 'verified' ? 'shield-checkmark' : 'shield-checkmark-outline'}
            title={t('_layout.verify_id')}
            subtitle={t(`verify_id.status_${store.verification.status}`)}
            onPress={() => router.push('/verify-id')}
          />
          {has('photographer') && (
            <>
              <ListItem
                icon="camera-outline"
                title={t('tabs_account.photographer_profile')}
                right={<Badge label={photographer ? photographer.status.replace('_', ' ') : t('tabs_account.not_started')} color={colors.accent} />}
                onPress={() => router.push('/pro/photographer')}
              />
              {photographer && (
                <ListItem icon="images-outline" title={t('tabs_account.manage_portfolio')} onPress={() => router.push({ pathname: '/pro/portfolio', params: { kind: 'photographer' } })} />
              )}
            </>
          )}
          {has('studio') && (
            <>
              <ListItem
                icon="business-outline"
                title={t('tabs_account.studio_profile')}
                right={<Badge label={studio ? studio.status.replace('_', ' ') : t('tabs_account.not_started')} color={colors.accent} />}
                onPress={() => router.push('/pro/studio')}
              />
              {studio && <ListItem icon="images-outline" title={t('tabs_account.studio_photos')} onPress={() => router.push({ pathname: '/pro/portfolio', params: { kind: 'studio' } })} />}
            </>
          )}
          <ListItem icon="calendar-outline" title={t('mini.title')} subtitle={t('mini.menu_sub')} onPress={() => router.push('/pro/mini-sessions')} />
          <ListItem icon="add-circle-outline" title={t('pro_stories.post_story')} subtitle={t('pro_stories.post_story_sub')} onPress={() => router.push('/story/new')} />
          <ListItem icon="star-outline" title={t('tabs_account.subscription_free_trial')} onPress={() => router.push('/pro/subscription')} />
          <ListItem icon="people-outline" title={t('tabs_account.find_creators')} onPress={() => router.push('/pro/creators')} />
        </Section>
      )}

      {has('creator') && (
        <Section title={t('tabs_account.creator')}>
          <ListItem
            icon="sparkles-outline"
            title={t('tabs_account.creator_page')}
            subtitle={creator?.openToCollab ? t('tabs_account.open_to_collaborations') : t('tabs_account.not_visible_for_collaborations')}
            onPress={() => router.push('/pro/creator')}
          />
          {!has('photographer') && !has('studio') ? (
            <ListItem icon="add-circle-outline" title={t('pro_stories.post_story')} subtitle={t('pro_stories.post_story_sub')} onPress={() => router.push('/story/new')} />
          ) : null}
        </Section>
      )}

      {has('location_owner') && (
        <Section title={t('tabs_account.locations')}>
          <ListItem icon="home-outline" title={t('tabs_account.my_locations')} subtitle={t('tabs_account.listings', { count: myLocations.length })} onPress={() => router.push('/location/mine')} />
          <ListItem icon="add-circle-outline" title={t('tabs_account.add_a_location')} onPress={() => router.push('/location/new')} />
        </Section>
      )}

      <Section title={t('tabs_account.market')}>
        <ListItem icon="book-outline" title={t('guide.title')} subtitle={t('guide.sub')} onPress={() => router.push('/guide')} />
        <ListItem icon="gift-outline" title={t('invite_friend.title')} subtitle={t('invite_friend.account_sub')} onPress={() => router.push('/invite')} />
        <ListItem icon="diamond-outline" title={t('gems.title')} subtitle={t('gems.account_sub')} onPress={() => router.push('/gems')} />
        <ListItem icon="briefcase-outline" title={t('tabs_account.jobs')} subtitle={t('tabs_account.jobs_sub')} onPress={() => router.push('/jobs')} />
        <ListItem icon="pricetag-outline" title={t('tabs_account.sales')} subtitle={t('tabs_account.sales_sub')} onPress={() => router.push('/sales')} />
        <ListItem icon="camera-outline" title={t('tabs_account.gear')} subtitle={t('tabs_account.gear_sub')} onPress={() => router.push('/gear')} />
      </Section>

      <Section title={t('account_prices.title')}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Text style={[font.body, { flex: 1 }]}>{t('account_prices.show_lbp')}</Text>
          <Switch value={store.showLbp} onValueChange={store.setShowLbp} trackColor={{ true: colors.primary }} />
        </Row>
        {store.showLbp ? <Muted>{t('account_prices.rate', { rate: store.usdLbpRate.toLocaleString('en-US') })}</Muted> : null}
      </Section>

      <Section title={t('tabs_account.language')}>
        <LanguageSwitch />
      </Section>

      {isAdmin && (
        <Section title={t('tabs_account.admin')}>
          <ListItem icon="shield-checkmark-outline" title={t('tabs_account.admin_dashboard')} onPress={() => router.push('/admin')} />
        </Section>
      )}

      <Section title={t('delete_account.safety_section')}>
        <ListItem icon="ban-outline" title={t('safety.blocked_people')} onPress={() => router.push('/blocked')} />
        <ListItem icon="trash-outline" title={t('delete_account.menu')} onPress={() => router.push('/delete-account')} />
      </Section>

      <Section title={t('legal.about')}>
        {/* Owner (16 Dec 2026): people follow SnapSpotter on Instagram from the account screen. */}
        <ListItem icon="logo-instagram" title={t('follow_us.title')} subtitle={`@${SNAPSPOTTER_INSTAGRAM}`} onPress={() => void openInstagram(SNAPSPOTTER_INSTAGRAM)} />
        <ListItem icon="book-outline" title={t('guide.title')} onPress={() => router.push('/guide')} />
        <ListItem icon="help-buoy-outline" title={t('tabs_account.help')} onPress={() => router.push('/help')} />
        <ListItem icon="bug-outline" title={t('feedback.menu')} onPress={() => router.push('/feedback')} />
        <ListItem icon="shield-checkmark-outline" title={t('legal.privacy')} onPress={() => router.push('/legal/privacy')} />
        <ListItem icon="document-text-outline" title={t('legal.terms')} onPress={() => router.push('/legal/terms')} />
      </Section>

      <Button
        title={t('tabs_account.log_out')}
        variant="ghost"
        style={{ marginTop: spacing.xl }}
        onPress={() => Alert.alert(t('tabs_account.log_out_2'), '', [{ text: t('tabs_account.cancel'), style: 'cancel' }, { text: t('tabs_account.log_out'), style: 'destructive', onPress: store.logOut }])}
      />
      <Pressable onPress={async () => { const r = await applyUpdateNow(true); if (r === 'latest') Alert.alert(t('app_update.latest')); else if (r === 'error') Alert.alert(t('app_update.error')); }} accessibilityRole="button" style={{ alignItems: 'center', paddingVertical: spacing.md }}>
        <Muted>{t('app_update.version', { v: versionLabel(Application.nativeApplicationVersion) })}</Muted>
      </Pressable>
    </Screen>
  );
}
