import { router } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Platform, Switch, Text, View } from 'react-native';
import { Avatar, Badge, Button, Card, Chip, Field, ListItem, Muted, Row, Screen, Section } from '../../src/components/ui';
import { useStore } from '../../src/store/AppStore';
import { colors, font, spacing } from '../../src/theme';
import { Language, language, setAppLanguage, t } from '../../src/i18n';

export default function Account() {
  const store = useStore();

  // Switching language restarts the app so the whole layout can flip to right-to-left.
  const chooseLanguage = (next: Language) => {
    if (next === language) return;
    const apply = () => {
      store.setLanguage(next);
      // Give the profile write a moment to reach the outbox before the reload.
      setTimeout(() => void setAppLanguage(next), 150);
    };
    if (Platform.OS === 'web') return apply();
    Alert.alert(t('account_language.restart_title'), t('account_language.restart_text'), [
      { text: t('tabs_account.cancel'), style: 'cancel' },
      { text: t('account_language.restart'), onPress: apply },
    ]);
  };
  const { user, requests, conversations, photographer, studio, creator, myLocations, isAdmin } = store;
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ fullName: user?.fullName ?? '', email: user?.email ?? '', phone: user?.phone ?? '' });
  if (!user) return null;

  const has = (r: string) => user.roles.includes(r as never);
  const openRequests = requests.filter((r) => r.direction === 'sent' && ['pending', 'offer_received'].includes(r.status)).length;

  return (
    <Screen>
      <Row style={{ marginBottom: spacing.lg }}>
        <Avatar size={64} uri={photographer?.avatar ?? creator?.avatar} name={user.fullName} />
        <View style={{ flex: 1 }}>
          <Text style={font.h2}>{user.fullName}</Text>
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

      <Section title={t('tabs_account.activity')}>
        <ListItem icon="chatbubbles-outline" title={t('tabs_account.messages')} subtitle={t('tabs_account.conversations', { length: conversations.length })} onPress={() => router.push('/messages')} />
        <ListItem
          icon="calendar-outline"
          title={t('tabs_account.my_requests')}
          subtitle={openRequests ? t('tabs_account.open', { openRequests: openRequests }) : t('tabs_account.bookings_and_offers')}
          onPress={() => router.push('/requests')}
        />
        <ListItem icon="bookmark-outline" title={t('tabs_account.saved')} onPress={() => router.push('/saved')} />
      </Section>

      {(has('photographer') || has('studio')) && (
        <Section title={t('tabs_account.professional')}>
          <ListItem icon="speedometer-outline" title={t('tabs_account.professional_dashboard')} onPress={() => router.push('/pro/dashboard')} />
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
        </Section>
      )}

      {has('location_owner') && (
        <Section title={t('tabs_account.locations')}>
          <ListItem icon="home-outline" title={t('tabs_account.my_locations')} subtitle={t('tabs_account.listings', { length: myLocations.length })} onPress={() => router.push('/location/mine')} />
          <ListItem icon="add-circle-outline" title={t('tabs_account.add_a_location')} onPress={() => router.push('/location/new')} />
        </Section>
      )}

      <Section title={t('tabs_account.add_a_role')}>
        <View style={{ gap: spacing.sm }}>
          {!has('photographer') && (
            <Button title={t('tabs_account.become_a_photographer')} variant="secondary" icon="camera-outline" onPress={() => { store.addRole('photographer'); router.push('/pro/photographer'); }} />
          )}
          {!has('studio') && (
            <Button title={t('tabs_account.list_a_studio')} variant="secondary" icon="business-outline" onPress={() => { store.addRole('studio'); router.push('/pro/studio'); }} />
          )}
          {!has('location_owner') && (
            <Button title={t('tabs_account.add_a_location_2')} variant="secondary" icon="home-outline" onPress={() => { store.addRole('location_owner'); router.push('/location/new'); }} />
          )}
          {!has('creator') && (
            <Button title={t('tabs_account.create_a_creator_page')} variant="secondary" icon="sparkles-outline" onPress={() => { store.addRole('creator'); router.push('/pro/creator'); }} />
          )}
        </View>
      </Section>

      <Section title={t('account_prices.title')}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Text style={[font.body, { flex: 1 }]}>{t('account_prices.show_lbp')}</Text>
          <Switch value={store.showLbp} onValueChange={store.setShowLbp} trackColor={{ true: colors.primary }} />
        </Row>
        {store.showLbp ? <Muted>{t('account_prices.rate', { rate: store.usdLbpRate.toLocaleString('en-US') })}</Muted> : null}
      </Section>

      <Section title={t('tabs_account.language')}>
        <Row>
          <Chip label={t('account_language.english')} selected={language === 'en'} onPress={() => chooseLanguage('en')} />
          <Chip label={t('account_language.arabic')} selected={language === 'ar'} onPress={() => chooseLanguage('ar')} />
        </Row>
      </Section>

      {isAdmin && (
        <Section title={t('tabs_account.admin')}>
          <ListItem icon="shield-checkmark-outline" title={t('tabs_account.admin_dashboard')} onPress={() => router.push('/admin')} />
        </Section>
      )}

      <Section title={t('legal.about')}>
        <ListItem icon="shield-checkmark-outline" title={t('legal.privacy')} onPress={() => router.push('/legal/privacy')} />
        <ListItem icon="document-text-outline" title={t('legal.terms')} onPress={() => router.push('/legal/terms')} />
      </Section>

      <Button
        title={t('tabs_account.log_out')}
        variant="ghost"
        style={{ marginTop: spacing.xl }}
        onPress={() => Alert.alert(t('tabs_account.log_out_2'), '', [{ text: t('tabs_account.cancel'), style: 'cancel' }, { text: t('tabs_account.log_out'), style: 'destructive', onPress: store.logOut }])}
      />
    </Screen>
  );
}
