import React, { useEffect, useState } from 'react';
import {
  SafeAreaView,
  View,
  Text,
  TextInput,
  Button,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  Modal,
} from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';

export default function ExpenseScreen() {
  const db = useSQLiteContext();

  const [expenses, setExpenses] = useState([]);
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('');
  const [note, setNote] = useState('');
  const [filter, setFilter] = useState('all'); // all | week | month
  const [editingExpense, setEditingExpense] = useState(null); // for editing

  // Load expenses from SQLite
  const loadExpenses = async () => {
    const rows = await db.getAllAsync(
      'SELECT * FROM expenses ORDER BY id DESC;'
    );
    setExpenses(rows);
  };

  // Add a new expense
  const addExpense = async () => {
    const amountNumber = parseFloat(amount);
    if (isNaN(amountNumber) || amountNumber <= 0) return;

    const trimmedCategory = category.trim();
    const trimmedNote = note.trim();
    if (!trimmedCategory) return;

    const today = new Date().toISOString().split('T')[0]; // YYYY-MM-DD

    await db.runAsync(
      'INSERT INTO expenses (amount, category, note, date) VALUES (?, ?, ?, ?);',
      [amountNumber, trimmedCategory, trimmedNote || null, today]
    );

    setAmount('');
    setCategory('');
    setNote('');
    loadExpenses();
  };

  // Delete an expense
  const deleteExpense = async (id) => {
    await db.runAsync('DELETE FROM expenses WHERE id = ?;', [id]);
    loadExpenses();
  };

  // Update an expense (Task 3)
  const handleSaveEdit = async () => {
    if (!editingExpense) return;

    const amountNumber = parseFloat(editingExpense.amount);
    const trimmedCategory = editingExpense.category.trim();
    const trimmedNote = editingExpense.note?.trim() || null;

    if (isNaN(amountNumber) || amountNumber <= 0 || !trimmedCategory) return;

    await db.runAsync(
      'UPDATE expenses SET amount = ?, category = ?, note = ? WHERE id = ?;',
      [amountNumber, trimmedCategory, trimmedNote, editingExpense.id]
    );

    setEditingExpense(null);
    loadExpenses();
  };

  // Filter expenses by current filter
  function filterExpenses(expenses, filterType) {
    const today = new Date();

    if (filterType === 'all') return expenses;

    if (filterType === 'month') {
      return expenses.filter((e) => {
        const d = new Date(e.date);
        return d.getMonth() === today.getMonth() && d.getFullYear() === today.getFullYear();
      });
    }

    if (filterType === 'week') {
      const firstDay = new Date(today);
      firstDay.setDate(today.getDate() - today.getDay()); // Sunday
      const lastDay = new Date(firstDay);
      lastDay.setDate(firstDay.getDate() + 6);
      return expenses.filter((e) => {
        const d = new Date(e.date);
        return d >= firstDay && d <= lastDay;
      });
    }

    return expenses;
  }

  // Filtered expenses based on current filter
  const filteredExpenses = filterExpenses(expenses, filter);

  // Task 2: Overall total
  const overallTotal = filteredExpenses.reduce(
    (acc, expense) => acc + Number(expense.amount),
    0
  );

  // Task 2: Totals by category
  const totalsByCategory = filteredExpenses.reduce((acc, expense) => {
    if (acc[expense.category]) {
      acc[expense.category] += Number(expense.amount);
    } else {
      acc[expense.category] = Number(expense.amount);
    }
    return acc;
  }, {});

  // Render each expense row
  const renderExpense = ({ item }) => (
    <View style={styles.expenseRow}>
      <TouchableOpacity
        style={{ flex: 1 }}
        onPress={() => setEditingExpense(item)} // open edit modal
      >
        <Text style={styles.expenseAmount}>${Number(item.amount).toFixed(2)}</Text>
        <Text style={styles.expenseCategory}>{item.category}</Text>
        <Text style={styles.expenseCategory}>{item.date}</Text>
        {item.note ? <Text style={styles.expenseNote}>{item.note}</Text> : null}
      </TouchableOpacity>
      <TouchableOpacity onPress={() => deleteExpense(item.id)}>
        <Text style={styles.delete}>✕</Text>
      </TouchableOpacity>
    </View>
  );

  // Initialize DB and load expenses
  useEffect(() => {
    async function setup() {
      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS expenses (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          amount REAL NOT NULL,
          category TEXT NOT NULL,
          note TEXT,
          date TEXT NOT NULL
        );
      `);
      await loadExpenses();
    }
    setup();
  }, []);

  return (
    <SafeAreaView style={styles.container}>
      <Text style={styles.heading}>Student Expense Tracker</Text>

      {/* Task 2: Totals Section */}
      <View style={{ marginBottom: 16 }}>
        <Text style={{ color: '#fff', fontWeight: '700', fontSize: 16 }}>
          Total Spending ({filter === 'all' ? 'All Time' : filter === 'week' ? 'This Week' : 'This Month'}): ${overallTotal.toFixed(2)}
        </Text>

        {Object.entries(totalsByCategory).map(([category, total]) => (
          <Text key={category} style={{ color: '#e5e7eb', marginLeft: 8 }}>
            {category}: ${total.toFixed(2)}
          </Text>
        ))}
      </View>

      {/* Filter Buttons */}
      <View style={{ flexDirection: 'row', justifyContent: 'space-around', marginVertical: 10 }}>
        <Button title="All" onPress={() => setFilter('all')} />
        <Button title="This Week" onPress={() => setFilter('week')} />
        <Button title="This Month" onPress={() => setFilter('month')} />
      </View>

      {/* Add Expense Form */}
      <View style={styles.form}>
        <TextInput
          style={styles.input}
          placeholder="Amount (e.g. 12.50)"
          placeholderTextColor="#9ca3af"
          keyboardType="numeric"
          value={amount}
          onChangeText={setAmount}
        />
        <TextInput
          style={styles.input}
          placeholder="Category (Food, Books, Rent...)"
          placeholderTextColor="#9ca3af"
          value={category}
          onChangeText={setCategory}
        />
        <TextInput
          style={styles.input}
          placeholder="Note (optional)"
          placeholderTextColor="#9ca3af"
          value={note}
          onChangeText={setNote}
        />
        <Button title="Add Expense" onPress={addExpense} />
      </View>

      {/* Expense List */}
      <FlatList
        data={filteredExpenses}
        keyExtractor={(item) => item.id.toString()}
        renderItem={renderExpense}
        ListEmptyComponent={<Text style={styles.empty}>No expenses yet.</Text>}
      />

      <Text style={styles.footer}>
        Enter your expenses and they’ll be saved locally with SQLite.
      </Text>

      {/* Edit Expense Modal */}
      <Modal visible={!!editingExpense} animationType="slide" transparent={true}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={{ fontWeight: '700', marginBottom: 8 }}>Edit Expense</Text>

            <TextInput
              style={styles.input}
              placeholder="Amount"
              keyboardType="numeric"
              value={editingExpense?.amount.toString() || ''}
              onChangeText={(text) => setEditingExpense({ ...editingExpense, amount: text })}
            />
            <TextInput
              style={styles.input}
              placeholder="Category"
              value={editingExpense?.category || ''}
              onChangeText={(text) => setEditingExpense({ ...editingExpense, category: text })}
            />
            <TextInput
              style={styles.input}
              placeholder="Note"
              value={editingExpense?.note || ''}
              onChangeText={(text) => setEditingExpense({ ...editingExpense, note: text })}
            />

            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 12 }}>
              <Button title="Cancel" onPress={() => setEditingExpense(null)} />
              <Button title="Save" onPress={handleSaveEdit} />
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

// Styles
const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, backgroundColor: '#111827' },
  heading: { fontSize: 24, fontWeight: '700', color: '#fff', marginBottom: 16 },
  form: { marginBottom: 16, gap: 8 },
  input: { padding: 10, backgroundColor: '#1f2937', color: '#fff', borderRadius: 8, borderWidth: 1, borderColor: '#374151' },
  expenseRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#1f2937', padding: 12, borderRadius: 8, marginBottom: 8 },
  expenseAmount: { fontSize: 18, fontWeight: '700', color: '#fbbf24' },
  expenseCategory: { fontSize: 14, color: '#e5e7eb' },
  expenseNote: { fontSize: 12, color: '#9ca3af' },
  delete: { color: '#f87171', fontSize: 20, marginLeft: 12 },
  empty: { color: '#9ca3af', marginTop: 24, textAlign: 'center' },
  footer: { textAlign: 'center', color: '#6b7280', marginTop: 12, fontSize: 12 },

  // Modal styles
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center' },
  modalContent: { width: '90%', padding: 16, backgroundColor: '#1f2937', borderRadius: 8 },
});
