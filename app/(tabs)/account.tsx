import { router } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { Avatar, Badge, Button, Card, Chip, Field, ListItem, Muted, Row, Screen, Section } from '../../src/components/ui';
import { useStore } from '../../src/store/AppStore';
import { colors, font, spacing } from '../../src/theme';

export default function Account() {
  const store = useStore();
  const { user, requests, conversations, photographer, studio, creator, myLocations, isAdmin } = store;
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ fullName: user?.fullName ?? '', email: user?.email ?? '', phone: user?.phone ?? '' });
  if (!user) return null;

  const has = (r: string) => user.roles.includes(r as never);
  const openRequests = requests.filter((r) => r.direction === 'sent' && ['pending', 'offer_received'].includes(r.status)).length;

  return (
    <Screen>
      <Row style={{ marginBottom: spacing.lg }}>
        <Avatar size={64} uri={photographer?.avatar ?? creator?.avatar} />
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
          <Field label="Full name" value={form.fullName} onChangeText={(t) => setForm({ ...form, fullName: t })} />
          <Field label="Email" value={form.email} autoCapitalize="none" onChangeText={(t) => setForm({ ...form, email: t })} />
          <Field label="Phone number" value={form.phone} keyboardType="phone-pad" onChangeText={(t) => setForm({ ...form, phone: t })} />
          <Row>
            <Button title="Cancel" variant="secondary" style={{ flex: 1 }} onPress={() => setEditing(false)} />
            <Button
              title="Save"
              style={{ flex: 1 }}
              onPress={() => {
                store.updateUser(form);
                setEditing(false);
              }}
            />
          </Row>
        </Card>
      ) : (
        <Button title="Edit personal details" variant="secondary" icon="create-outline" onPress={() => setEditing(true)} />
      )}

      <Section title="Activity">
        <ListItem icon="chatbubbles-outline" title="Messages" subtitle={`${conversations.length} conversations`} onPress={() => router.push('/messages')} />
        <ListItem
          icon="calendar-outline"
          title="My Requests"
          subtitle={openRequests ? `${openRequests} open` : 'Bookings and offers'}
          onPress={() => router.push('/requests')}
        />
        <ListItem icon="bookmark-outline" title="Saved" onPress={() => router.push('/saved')} />
      </Section>

      {(has('photographer') || has('studio')) && (
        <Section title="Professional">
          <ListItem icon="speedometer-outline" title="Professional dashboard" onPress={() => router.push('/pro/dashboard')} />
          {has('photographer') && (
            <>
              <ListItem
                icon="camera-outline"
                title="Photographer profile"
                right={<Badge label={photographer ? photographer.status.replace('_', ' ') : 'not started'} color={colors.accent} />}
                onPress={() => router.push('/pro/photographer')}
              />
              {photographer && (
                <ListItem icon="images-outline" title="Manage portfolio" onPress={() => router.push({ pathname: '/pro/portfolio', params: { kind: 'photographer' } })} />
              )}
            </>
          )}
          {has('studio') && (
            <>
              <ListItem
                icon="business-outline"
                title="Studio profile"
                right={<Badge label={studio ? studio.status.replace('_', ' ') : 'not started'} color={colors.accent} />}
                onPress={() => router.push('/pro/studio')}
              />
              {studio && <ListItem icon="images-outline" title="Studio photos" onPress={() => router.push({ pathname: '/pro/portfolio', params: { kind: 'studio' } })} />}
            </>
          )}
          <ListItem icon="star-outline" title="Subscription & free trial" onPress={() => router.push('/pro/subscription')} />
          <ListItem icon="people-outline" title="Find Creators" onPress={() => router.push('/pro/creators')} />
        </Section>
      )}

      {has('creator') && (
        <Section title="Creator">
          <ListItem
            icon="sparkles-outline"
            title="Creator page"
            subtitle={creator?.openToCollab ? 'Open to collaborations' : 'Not visible for collaborations'}
            onPress={() => router.push('/pro/creator')}
          />
        </Section>
      )}

      {has('location_owner') && (
        <Section title="Locations">
          <ListItem icon="home-outline" title="My Locations" subtitle={`${myLocations.length} listings`} onPress={() => router.push('/location/mine')} />
          <ListItem icon="add-circle-outline" title="Add a location" onPress={() => router.push('/location/new')} />
        </Section>
      )}

      <Section title="Add a role">
        <View style={{ gap: spacing.sm }}>
          {!has('photographer') && (
            <Button title="Become a Photographer" variant="secondary" icon="camera-outline" onPress={() => { store.addRole('photographer'); router.push('/pro/photographer'); }} />
          )}
          {!has('studio') && (
            <Button title="List a Studio" variant="secondary" icon="business-outline" onPress={() => { store.addRole('studio'); router.push('/pro/studio'); }} />
          )}
          {!has('location_owner') && (
            <Button title="Add a Location" variant="secondary" icon="home-outline" onPress={() => { store.addRole('location_owner'); router.push('/location/new'); }} />
          )}
          {!has('creator') && (
            <Button title="Create a Creator page" variant="secondary" icon="sparkles-outline" onPress={() => { store.addRole('creator'); router.push('/pro/creator'); }} />
          )}
        </View>
      </Section>

      <Section title="Language">
        <Row>
          <Chip label="English" selected={user.language === 'en'} onPress={() => store.setLanguage('en')} />
          <Chip label="العربية" selected={user.language === 'ar'} onPress={() => store.setLanguage('ar')} />
        </Row>
      </Section>

      {isAdmin && (
        <Section title="Admin">
          <ListItem icon="shield-checkmark-outline" title="Admin dashboard" onPress={() => router.push('/admin')} />
        </Section>
      )}

      <Button
        title="Log out"
        variant="ghost"
        style={{ marginTop: spacing.xl }}
        onPress={() => Alert.alert('Log out?', '', [{ text: 'Cancel', style: 'cancel' }, { text: 'Log out', style: 'destructive', onPress: store.logOut }])}
      />
    </Screen>
  );
}
