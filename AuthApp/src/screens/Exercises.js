// "Exercises" tab, built with React Navigation's stack navigator (push & pop).
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import FormScreen, { ConfirmScreen } from '../forms/FormScreen';
import { FORMS } from '../forms/definitions';
import { ProductDetails, ProductList, ShopHome } from '../exercises/Shop';
import ApiLab from '../lab/ApiLab';
import { H, colors } from '../ui';

const Stack = createNativeStackNavigator();

function Menu({ navigation }) {
  const Item = ({ title, to, params }) => (
    <Pressable accessibilityRole="button" style={styles.item} onPress={() => navigation.navigate(to, params)}>
      <Text style={styles.text}>{title}</Text>
    </Pressable>
  );
  return (
    <ScrollView contentContainerStyle={styles.page}>
      <H>Class exercise</H>
      <Item title="Stack navigation: shop" to="ShopHome" />
      <View style={styles.gap} />
      <H>Form exercises</H>
      {FORMS.map((f) => <Item key={f.id} title={`${f.number}. ${f.title} form`} to="Form" params={{ id: f.id }} />)}
      <View style={styles.gap} />
      <H>HTTP requests</H>
      <Item title="API lab: 8 class exercises" to="ApiLab" />
    </ScrollView>
  );
}

export default function Exercises() {
  return (
    <NavigationContainer>
      <Stack.Navigator initialRouteName="Menu">
        <Stack.Screen name="Menu" component={Menu} options={{ title: 'Exercises' }} />
        <Stack.Screen name="ShopHome" component={ShopHome} options={{ title: 'Shop' }} />
        <Stack.Screen name="ProductList" component={ProductList} options={{ title: 'Product list' }} />
        <Stack.Screen name="ProductDetails" component={ProductDetails} options={{ title: 'Product details' }} />
        <Stack.Screen name="Form" component={FormScreen}
          options={({ route }) => ({ title: FORMS.find((f) => f.id === route.params.id).title })} />
        <Stack.Screen name="Confirm" component={ConfirmScreen} options={{ title: 'Confirm transfer' }} />
        <Stack.Screen name="ApiLab" component={ApiLab} options={{ title: 'API lab' }} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  page: { padding: 14 },
  gap: { height: 12 },
  item: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: 14, marginBottom: 8 },
  text: { fontSize: 15, fontWeight: '600', color: colors.text },
});
