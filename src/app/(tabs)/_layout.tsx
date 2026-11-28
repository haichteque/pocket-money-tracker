/**
 * Bottom tabs for budgets and loans.
 */
import { Tabs } from 'expo-router';
import { StyleSheet, View, type ColorValue } from 'react-native';
import { Colors, FontSize, FontWeight } from '@/constants/theme';

function BudgetsIcon({ color }: { color: ColorValue }) {
  return (
    <View style={styles.budgetsIcon}>
      <View style={[styles.budgetsLine, { backgroundColor: color }]} />
      <View style={[styles.budgetsLine, { backgroundColor: color }]} />
      <View style={[styles.budgetsLine, { backgroundColor: color }]} />
    </View>
  );
}

function LoansIcon({ color }: { color: ColorValue }) {
  return (
    <View style={[styles.loansIcon, { borderColor: color }]}>
      <View style={[styles.loansLine, { backgroundColor: color }]} />
    </View>
  );
}

function AccountIcon({ color }: { color: ColorValue }) {
  return (
    <View style={styles.accountIcon}>
      <View style={[styles.accountHead, { backgroundColor: color }]} />
      <View style={[styles.accountBody, { backgroundColor: color }]} />
    </View>
  );
}

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: Colors.surface,
          borderTopColor: Colors.border,
        },
        tabBarActiveTintColor: Colors.primary,
        tabBarInactiveTintColor: Colors.textTertiary,
        tabBarLabelStyle: {
          fontSize: FontSize.xs,
          fontWeight: FontWeight.medium,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Budgets',
          tabBarIcon: ({ color }) => <BudgetsIcon color={color} />,
        }}
      />
      <Tabs.Screen
        name="loans"
        options={{
          title: 'Loans',
          tabBarIcon: ({ color }) => <LoansIcon color={color} />,
        }}
      />
      <Tabs.Screen
        name="account"
        options={{
          title: 'Account',
          tabBarIcon: ({ color }) => <AccountIcon color={color} />,
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  budgetsIcon: {
    width: 18,
    height: 14,
    justifyContent: 'space-between',
  },
  budgetsLine: {
    height: 2,
    borderRadius: 1,
  },
  loansIcon: {
    width: 18,
    height: 14,
    borderWidth: 1.5,
    borderRadius: 3,
    justifyContent: 'center',
    paddingHorizontal: 2,
  },
  loansLine: {
    height: 1.5,
  },
  accountIcon: {
    width: 18,
    height: 16,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  accountHead: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    marginBottom: 2,
  },
  accountBody: {
    width: 16,
    height: 7,
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8,
  },
});
