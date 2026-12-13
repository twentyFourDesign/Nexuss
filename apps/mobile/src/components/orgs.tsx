import { Text, View } from 'react-native';
import type { Org, VerifyStatus } from '../lib/orgs';
import { color, font } from '../theme';
import { VerifiedTag } from './history';
import { Tag } from './ui';

/** Initials on a dark tile: organizations have no photo in this release. */
export const OrgMark = ({ org, size = 56 }: { org: Pick<Org, 'name'>; size?: number }) => {
  const ini = org.name.replace(/\(.*?\)/g, '').split(/[\s&]+/).filter((w) => /^[A-Za-z]/.test(w) && !/^(ltd|limited|plc|inc|llc|the|of|and)$/i.test(w.replace(/\./g, ''))).slice(0, 3).map((w) => w[0].toUpperCase()).join('');
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.22, backgroundColor: color.slate, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontFamily: font.bold, fontSize: size * 0.32, color: color.white }}>{ini || '?'}</Text>
    </View>
  );
};

export const StatusTag = ({ s }: { s: VerifyStatus }) =>
  s === 'verified' ? <VerifiedTag label="Verified organization" /> : <Tag label={{ unverified: 'Not verified yet', pending: 'Verification in review', declined: 'Verification declined', verified: '' }[s]} tone={s === 'declined' ? 'red' : 'bronze'} />;
