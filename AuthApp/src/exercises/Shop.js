// Class exercise: Stack Navigation (push & pop). Home -> Product List -> Product Details.
import React from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button, Card, H, P, colors } from '../ui';

const PRODUCTS = [
  { id: '1', name: 'Phone case', price: 8500, about: 'Shock-absorbing silicone case.' },
  { id: '2', name: 'USB-C cable', price: 4000, about: 'One metre braided charging cable.' },
  { id: '3', name: 'Power bank', price: 25000, about: '10,000 mAh with two outputs.' },
  { id: '4', name: 'Wireless earbuds', price: 32000, about: 'Bluetooth earbuds with charging case.' },
];

export function ShopHome({ route, navigation }) {
  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Card>
        <H>Shop home</H>
        <P>{route.params?.chosen ? `You chose: ${route.params.chosen}` : 'Nothing chosen yet.'}</P>
        <Button title="Browse products" onPress={() => navigation.navigate('ProductList', { category: 'Accessories' })} />
      </Card>
    </ScrollView>
  );
}

export function ProductList({ route, navigation }) {
  return (
    <FlatList
      contentContainerStyle={styles.page}
      ListHeaderComponent={<P>{`Category received from Home: ${route.params.category}`}</P>}
      data={PRODUCTS}
      keyExtractor={(item) => item.id}
      renderItem={({ item }) => (
        <Pressable accessibilityRole="button" style={styles.row} onPress={() => navigation.navigate('ProductDetails', { product: item })}>
          <Text style={styles.name}>{item.name}</Text>
          <Text style={styles.price}>{`${item.price} RWF`}</Text>
        </Pressable>
      )}
    />
  );
}

export function ProductDetails({ route, navigation }) {
  const { product } = route.params;                                  // data passed between screens
  const next = PRODUCTS[Number(product.id) % PRODUCTS.length];
  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Card>
        <H>{product.name}</H>
        <Text style={styles.price}>{`${product.price} RWF`}</Text>
        <P>{product.about}</P>
        <Button title="Choose this product" onPress={() => navigation.popTo('ShopHome', { chosen: product.name })} />
        <Button kind="secondary" title={`Push: view ${next.name}`} onPress={() => navigation.push('ProductDetails', { product: next })} />
        <Button kind="secondary" title="Pop: go back" onPress={() => navigation.goBack()} />
        <Button kind="link" title="Pop to top" onPress={() => navigation.popToTop()} />
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 14 },
  row: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: 14, marginBottom: 10 },
  name: { fontSize: 16, fontWeight: '700', color: colors.text },
  price: { fontSize: 14, color: colors.primary, marginTop: 2, marginBottom: 6 },
});
