import { useState, useEffect, useRef } from 'react'
import { onAuthStateChanged, signOut } from 'firebase/auth'
import { doc, getDoc, setDoc, collection, query, where, getDocs } from 'firebase/firestore'
import { auth, db } from './firebase'
import Auth from './Auth'
import './App.css'

function App() {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [lists, setLists] = useState([])
  const [currentListId, setCurrentListId] = useState(null)
  const [ToDos, setToDos] = useState([])
  const [taskName, setTaskName] = useState('')
  const [dueDate, setDueDate] = useState('')
  const [priority, setPriority] = useState('medium')
  const [newListName, setNewListName] = useState('')
  const [timerTimeInput, setTimerTimeInput] = useState('25:00')
  const [timerSeconds, setTimerSeconds] = useState(0)
  const [timerMinutes, setTimerMinutes] = useState(25)
  const [timerHours, setTimerHours] = useState(0)
  const [isTimerRunning, setIsTimerRunning] = useState(false)
  const timerIntervalRef = useRef(null)
  const [showCalendar, setShowCalendar] = useState(false)
  const [calendarMonth, setCalendarMonth] = useState(new Date().getMonth())
  const [calendarYear, setCalendarYear] = useState(new Date().getFullYear())
  const calendarRef = useRef(null)
  const [draggedItem, setDraggedItem] = useState(null)
  const [dragOverIndex, setDragOverIndex] = useState(null)

  // Affirmations
  const affirmations = [
    "You're doing great! Keep going!",
    "Every step forward is progress.",
    "You have the power to achieve your goals.",
    "Today is a fresh start full of possibilities.",
    "You are capable of amazing things.",
    "Believe in yourself and your abilities.",
    "Your hard work will pay off.",
    "You're stronger than you think.",
    "Small progress is still progress.",
    "You've got this!",
    "Success is a journey, not a destination.",
    "You're making a difference.",
    "Stay positive and keep moving forward.",
    "Your potential is limitless.",
    "Every challenge makes you stronger.",
    "You're on the right path.",
    "Great things take time, and you're doing great.",
    "You deserve all the good things coming your way.",
    "Keep pushing forward, you're almost there.",
    "You are enough, just as you are."
  ]

  const [currentAffirmation, setCurrentAffirmation] = useState(() => {
    return affirmations[Math.floor(Math.random() * affirmations.length)]
  })

  const getNewAffirmation = () => {
    const randomIndex = Math.floor(Math.random() * affirmations.length)
    setCurrentAffirmation(affirmations[randomIndex])
  }

  // Update calendar month/year when dueDate changes
  useEffect(() => {
    if (dueDate) {
      const date = new Date(dueDate)
      setCalendarMonth(date.getMonth())
      setCalendarYear(date.getFullYear())
    }
  }, [dueDate])

  // Firebase Auth state listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setUser(user)
      setLoading(false)
      
      if (user) {
        // Load user data from Firestore
        await loadUserData(user.uid)
      } else {
        // Clear data when logged out
        setLists([])
        setToDos([])
        setCurrentListId(null)
      }
    })

    return () => unsubscribe()
  }, [])

  // Load user data from Firestore
  const loadUserData = async (userId) => {
    try {
      const userDocRef = doc(db, 'users', userId)
      const userDoc = await getDoc(userDocRef)
      
      if (userDoc.exists()) {
        const userData = userDoc.data()
        const userLists = userData.lists || []
        const savedCurrentListId = userData.currentListId
        
        if (userLists.length > 0) {
          setLists(userLists)
          const listId = savedCurrentListId || userLists[0].id
          setCurrentListId(listId)
          const currentList = userLists.find(list => list.id === listId)
          if (currentList) {
            const todosWithOrder = (currentList.ToDos || []).map((todo, idx) => ({
              ...todo,
              order: todo.order !== undefined ? todo.order : idx
            }))
            setToDos(todosWithOrder)
          }
        } else {
          // Create default list for new user
          const defaultList = {
            id: Date.now(),
            name: 'My ToDo List',
            ToDos: []
          }
          setLists([defaultList])
          setCurrentListId(defaultList.id)
          setToDos([])
          await saveUserData(userId, [defaultList], defaultList.id)
        }
      } else {
        // Create default list for new user
        const defaultList = {
          id: Date.now(),
          name: 'My ToDo List',
          ToDos: []
        }
        setLists([defaultList])
        setCurrentListId(defaultList.id)
        setToDos([])
        await saveUserData(userId, [defaultList], defaultList.id)
      }
    } catch (error) {
      console.error('Error loading user data:', error)
    }
  }

  // Save user data to Firestore
  const saveUserData = async (userId, listsToSave, currentListIdToSave) => {
    try {
      const userDocRef = doc(db, 'users', userId)
      await setDoc(userDocRef, {
        lists: listsToSave,
        currentListId: currentListIdToSave,
        updatedAt: new Date().toISOString()
      }, { merge: true })
    } catch (error) {
      console.error('Error saving user data:', error)
    }
  }

  // Save lists to Firestore whenever lists change
  useEffect(() => {
    if (user && lists.length > 0) {
      saveUserData(user.uid, lists, currentListId)
    }
  }, [lists, currentListId, user])

  // Update current list's To Dos when To Dos change
  useEffect(() => {
    if (currentListId && lists.length > 0) {
      setLists(prevLists =>
        prevLists.map(list =>
          list.id === currentListId ? { ...list, ToDos } : list
        )
      )
    }
  }, [ToDos])

  const addToDo = () => {
    if (taskName.trim() !== '') {
      const newToDo = {
        id: Date.now(),
        text: taskName.trim(),
        completed: false,
        createdAt: new Date().toISOString(),
        dueDate: dueDate || null,
        priority: priority || 'medium'
      }
      setToDos([...ToDos, newToDo])
      setTaskName('')
      setDueDate('')
      setPriority('medium')
    }
  }

  const toggleToDo = (id) => {
    setToDos(ToDos.map(ToDo =>
      ToDo.id === id ? { ...ToDo, completed: !ToDo.completed } : ToDo
    ))
  }

  const deleteToDo = (id) => {
    setToDos(ToDos.filter(ToDo => ToDo.id !== id))
  }

  const clearCompleted = () => {
    setToDos(ToDos.filter(ToDo => !ToDo.completed))
  }

  const createNewList = () => {
    if (newListName.trim() !== '') {
      const newList = {
        id: Date.now(),
        name: newListName.trim(),
        ToDos: []
      }
      setLists([...lists, newList])
      setCurrentListId(newList.id)
      setToDos([])
      setNewListName('')
    }
  }

  const switchList = (listId) => {
    const selectedList = lists.find(list => list.id === listId)
    if (selectedList) {
      setCurrentListId(listId)
      // Ensure all todos have an order property
      const todosWithOrder = (selectedList.ToDos || []).map((todo, idx) => ({
        ...todo,
        order: todo.order !== undefined ? todo.order : idx
      }))
      setToDos(todosWithOrder)
    }
  }

  const deleteList = (listId, e) => {
    e.stopPropagation()
    if (lists.length <= 1) {
      alert('You must have at least one list!')
      return
    }

    const updatedLists = lists.filter(list => list.id !== listId)
    setLists(updatedLists)

    if (currentListId === listId) {
      // Switch to first available list
      setCurrentListId(updatedLists[0].id)
      setToDos(updatedLists[0].ToDos || [])
    }
  }

  const getCurrentListName = () => {
    const currentList = lists.find(list => list.id === currentListId)
    return currentList ? currentList.name : 'My ToDo List'
  }

  const startEditingTitle = () => {
    const currentName = getCurrentListName()
    setEditingTitleValue(currentName)
    setEditingTitle(true)
  }

  const saveTitle = () => {
    if (editingTitleValue.trim() !== '' && currentListId) {
      setLists(lists.map(list =>
        list.id === currentListId ? { ...list, name: editingTitleValue.trim() } : list
      ))
    }
    setEditingTitle(false)
    setEditingTitleValue('')
  }

  const cancelEditingTitle = () => {
    setEditingTitle(false)
    setEditingTitleValue('')
  }

  // Sort todos so completed ones appear at the bottom
  // Active todos (completed = false) come first, completed todos go to bottom
  // Within each group, maintain manual order
  const sortedToDos = [...ToDos].sort((a, b) => {
    if (a.completed === b.completed) {
      // If both have same completion status, sort by order property
      const orderA = a.order !== undefined ? a.order : a.id
      const orderB = b.order !== undefined ? b.order : b.id
      return orderA - orderB
    }
    // Active todos (false) come before completed todos (true)
    return a.completed ? 1 : -1
  })

  // Drag and drop handlers
  const handleDragStart = (e, index) => {
    setDraggedItem(index)
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData('text/html', e.target.outerHTML)
  }

  const handleDragOver = (e, index) => {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
    setDragOverIndex(index)
  }

  const handleDragLeave = () => {
    setDragOverIndex(null)
  }

  const handleDrop = (e, dropIndex) => {
    e.preventDefault()
    setDragOverIndex(null)

    if (draggedItem === null || draggedItem === dropIndex) {
      setDraggedItem(null)
      return
    }

    const draggedToDo = sortedToDos[draggedItem]
    const dropToDo = sortedToDos[dropIndex]

    // Only allow reordering within the same group (active or completed)
    if (draggedToDo.completed !== dropToDo.completed) {
      setDraggedItem(null)
      return
    }

    // Create a new array with reordered items
    const newToDos = [...sortedToDos]
    const [removed] = newToDos.splice(draggedItem, 1)
    newToDos.splice(dropIndex, 0, removed)

    // Update order property for all items in the same completion group
    const groupStart = newToDos.findIndex(t => t.completed === draggedToDo.completed)
    const groupEnd = newToDos.findLastIndex(t => t.completed === draggedToDo.completed)

    // Update order for items in this group
    const updatedToDos = newToDos.map((todo, idx) => {
      if (idx >= groupStart && idx <= groupEnd && todo.completed === draggedToDo.completed) {
        return { ...todo, order: idx - groupStart }
      }
      return todo
    })

    // Map back to original ToDos array order
    const finalToDos = ToDos.map(todo => {
      const updated = updatedToDos.find(u => u.id === todo.id)
      return updated || todo
    })

    setToDos(finalToDos)
    setDraggedItem(null)
  }

  const handleDragEnd = () => {
    setDraggedItem(null)
    setDragOverIndex(null)
  }

  const activeToDosCount = ToDos.filter(ToDo => !ToDo.completed).length
  const completedToDosCount = ToDos.filter(ToDo => ToDo.completed).length

  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && e.target.tagName !== 'TEXTAREA' && e.target.tagName !== 'SELECT') {
      addToDo()
    }
  }

  const getPriorityColor = (priority) => {
    switch (priority) {
      case 'high':
        return '#ff6b6b'
      case 'medium':
        return '#ffa500'
      case 'low':
        return '#d4a574'
      default:
        return '#d4a574'
    }
  }

  const getPriorityBackgroundColor = (priority) => {
    switch (priority) {
      case 'high':
        return '#ffe6e6' // Light red
      case 'medium':
        return '#fff4e6' // Light orange
      case 'low':
        return '#fffef0' // Light yellow
      default:
        return 'transparent'
    }
  }

  const formatDate = (dateString) => {
    if (!dateString) return null
    const date = new Date(dateString)
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
  }

  // Timer functions
  useEffect(() => {
    if (isTimerRunning) {
      timerIntervalRef.current = setInterval(() => {
        setTimerSeconds(prev => {
          if (prev > 0) {
            return prev - 1
          } else {
            setTimerMinutes(prev => {
              if (prev > 0) {
                return prev - 1
              } else {
                setTimerHours(prev => {
                  if (prev > 0) {
                    return prev - 1
                  } else {
                    setIsTimerRunning(false)
                    return 0
                  }
                })
                return 59
              }
            })
            return 59
          }
        })
      }, 1000)
    } else {
      if (timerIntervalRef.current) {
        clearInterval(timerIntervalRef.current)
        timerIntervalRef.current = null
      }
    }

    return () => {
      if (timerIntervalRef.current) {
        clearInterval(timerIntervalRef.current)
      }
    }
  }, [isTimerRunning])

  const startTimer = () => {
    if (timerHours === 0 && timerMinutes === 0 && timerSeconds === 0) {
      return
    }
    setIsTimerRunning(true)
  }

  const pauseTimer = () => {
    setIsTimerRunning(false)
  }

  const resetTimer = () => {
    setIsTimerRunning(false)
    const parsed = parseTimeInput(timerTimeInput)
    setTimerHours(parsed.hours)
    setTimerMinutes(parsed.minutes)
    setTimerSeconds(parsed.seconds)
  }

  const formatTime = (hours, minutes, seconds) => {
    const h = hours.toString().padStart(2, '0')
    const m = minutes.toString().padStart(2, '0')
    const s = seconds.toString().padStart(2, '0')
    return hours > 0 ? `${h}:${m}:${s}` : `${m}:${s}`
  }

  const parseTimeInput = (timeString) => {
    // Parse time in format HH:MM:SS or MM:SS
    const parts = timeString.split(':').map(part => parseInt(part) || 0)

    if (parts.length === 2) {
      // MM:SS format
      return { hours: 0, minutes: parts[0], seconds: parts[1] }
    } else if (parts.length === 3) {
      // HH:MM:SS format
      return { hours: parts[0], minutes: parts[1], seconds: parts[2] }
    }
    return { hours: 0, minutes: 0, seconds: 0 }
  }

  const handleTimeInputChange = (value) => {
    setTimerTimeInput(value)
    const parsed = parseTimeInput(value)
    setTimerHours(parsed.hours)
    setTimerMinutes(parsed.minutes)
    setTimerSeconds(parsed.seconds)
  }

  // Calendar functions
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (calendarRef.current && !calendarRef.current.contains(event.target)) {
        setShowCalendar(false)
      }
    }

    if (showCalendar) {
      document.addEventListener('mousedown', handleClickOutside)
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [showCalendar])

  const getDaysInMonth = (month, year) => {
    return new Date(year, month + 1, 0).getDate()
  }

  const getFirstDayOfMonth = (month, year) => {
    return new Date(year, month, 1).getDay()
  }

  const navigateMonth = (direction) => {
    if (direction === 'prev') {
      if (calendarMonth === 0) {
        setCalendarMonth(11)
        setCalendarYear(calendarYear - 1)
      } else {
        setCalendarMonth(calendarMonth - 1)
      }
    } else {
      if (calendarMonth === 11) {
        setCalendarMonth(0)
        setCalendarYear(calendarYear + 1)
      } else {
        setCalendarMonth(calendarMonth + 1)
      }
    }
  }

  const selectDate = (day) => {
    const selectedDate = new Date(calendarYear, calendarMonth, day)
    const formattedDate = selectedDate.toISOString().split('T')[0]
    setDueDate(formattedDate)
    setShowCalendar(false)
  }

  const formatDateForDisplay = (dateString) => {
    if (!dateString) return ''
    const date = new Date(dateString)
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
  }

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ]

  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

  const renderCalendar = () => {
    const daysInMonth = getDaysInMonth(calendarMonth, calendarYear)
    const firstDay = getFirstDayOfMonth(calendarMonth, calendarYear)
    const days = []

    // Add empty cells for days before the first day of the month
    for (let i = 0; i < firstDay; i++) {
      days.push(null)
    }

    // Add days of the month
    for (let day = 1; day <= daysInMonth; day++) {
      days.push(day)
    }

    return days
  }

  const isToday = (day) => {
    if (!day) return false
    const today = new Date()
    return (
      day === today.getDate() &&
      calendarMonth === today.getMonth() &&
      calendarYear === today.getFullYear()
    )
  }

  const isSelected = (day) => {
    if (!day || !dueDate) return false
    const selected = new Date(dueDate)
    return (
      day === selected.getDate() &&
      calendarMonth === selected.getMonth() &&
      calendarYear === selected.getFullYear()
    )
  }

  const handleSignOut = async () => {
    try {
      await signOut(auth)
    } catch (error) {
      console.error('Error signing out:', error)
    }
  }

  if (loading) {
    return (
      <div className="app">
        <div style={{ 
          display: 'flex', 
          justifyContent: 'center', 
          alignItems: 'center', 
          height: '100vh',
          fontSize: '1.5rem',
          color: 'var(--text-primary)'
        }}>
          Loading...
        </div>
      </div>
    )
  }

  if (!user) {
    return <Auth onAuthSuccess={() => {}} />
  }

  return (
    <div className="app">
      <div className="sidebar">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', paddingBottom: '1rem', borderBottom: '2px solid var(--border-color)' }}>
          <h2 className="sidebar-title" style={{ margin: 0 }}>ToDo Lists</h2>
          <button 
            onClick={handleSignOut}
            className="sign-out-button"
            title="Sign Out"
          >
            Sign Out
          </button>
        </div>

        <div className="new-list-container">
          <input
            type="text"
            className="new-list-input"
            placeholder="New list name..."
            value={newListName}
            onChange={(e) => setNewListName(e.target.value)}
            onKeyPress={(e) => e.key === 'Enter' && createNewList()}
          />
          <button className="new-list-button" onClick={createNewList}>
            +
          </button>
        </div>

        <div className="lists-container">
          {lists.map(list => {
            const listToDos = list.ToDos || []
            const activeCount = listToDos.filter(ToDo => !ToDo.completed).length
            const isActive = currentListId === list.id

            return (
              <div
                key={list.id}
                className={`list-item ${isActive ? 'active' : ''}`}
                onClick={() => switchList(list.id)}
              >
                <div className="list-item-content">
                  <span className="list-item-name">{list.name}</span>
                  <span className="list-item-count">{activeCount} active</span>
                </div>
                {lists.length > 1 && (
                  <button
                    className="delete-list-button"
                    onClick={(e) => deleteList(list.id, e)}
                    aria-label="Delete list"
                  >
                    ×
                  </button>
                )}
              </div>
            )
          })}
        </div>

        <div className="timer-section">
          <h3 className="timer-title">Timer</h3>
          <input
            type="text"
            className="timer-display"
            value={isTimerRunning ? formatTime(timerHours, timerMinutes, timerSeconds) : timerTimeInput}
            onChange={(e) => {
              if (!isTimerRunning) {
                const value = e.target.value
                // Allow only numbers and colons
                if (/^[\d:]*$/.test(value) && value.split(':').length <= 3) {
                  handleTimeInputChange(value)
                }
              }
            }}
            onBlur={(e) => {
              if (!isTimerRunning) {
                // Format the input on blur
                const parsed = parseTimeInput(e.target.value)
                if (parsed.hours > 0) {
                  const formatted = `${parsed.hours.toString().padStart(2, '0')}:${parsed.minutes.toString().padStart(2, '0')}:${parsed.seconds.toString().padStart(2, '0')}`
                  setTimerTimeInput(formatted)
                } else {
                  const formatted = `${parsed.minutes.toString().padStart(2, '0')}:${parsed.seconds.toString().padStart(2, '0')}`
                  setTimerTimeInput(formatted)
                }
              }
            }}
            onFocus={(e) => {
              if (!isTimerRunning) {
                e.target.select()
              }
            }}
            disabled={isTimerRunning}
            placeholder="25:00"
            readOnly={isTimerRunning}
          />

          <div className="timer-controls">
            <div className="timer-buttons">
              {!isTimerRunning ? (
                <button className="timer-button timer-start" onClick={startTimer}>
                  Start
                </button>
              ) : (
                <button className="timer-button timer-pause" onClick={pauseTimer}>
                  Pause
                </button>
              )}
              <button className="timer-button timer-reset" onClick={resetTimer}>
                Reset
              </button>
            </div>
          </div>
        </div>

        <div className="affirmation-section">
          <h3 className="affirmation-title">Daily Affirmation</h3>
          <div className="affirmation-box">
            <p className="affirmation-text">{currentAffirmation}</p>
          </div>
          <button className="affirmation-button" onClick={getNewAffirmation}>
            Get Another
          </button>
        </div>
      </div>

      <div className="ToDo-container">
        <div className="ToDo-title-container">
          {editingTitle ? (
            <input
              type="text"
              className="ToDo-title-edit"
              value={editingTitleValue}
              onChange={(e) => setEditingTitleValue(e.target.value)}
              onBlur={saveTitle}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  saveTitle()
                } else if (e.key === 'Escape') {
                  cancelEditingTitle()
                }
              }}
              autoFocus
            />
          ) : (
            <h1 
              className="ToDo-title"
              onClick={startEditingTitle}
              title="Click to edit"
            >
              {getCurrentListName()}
              <span className="edit-icon">✏️</span>
            </h1>
          )}
        </div>

        <div className="ToDo-form-section">
          <h2 className="form-section-title">Create New Task</h2>
          <div className="ToDo-form">
            <div className="form-group">
              <label htmlFor="task-name" className="form-label">Task Name</label>
              <input
                id="task-name"
                type="text"
                className="form-input"
                placeholder="Enter task name..."
                value={taskName}
                onChange={(e) => setTaskName(e.target.value)}
                onKeyPress={handleKeyPress}
              />
            </div>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="due-date" className="form-label">Due Date</label>
                <div className="date-picker-container" ref={calendarRef}>
                  <input
                    id="due-date"
                    type="text"
                    className="form-input date-input"
                    value={formatDateForDisplay(dueDate)}
                    placeholder="Select a date..."
                    readOnly
                    onClick={() => {
                      if (dueDate) {
                        const date = new Date(dueDate)
                        setCalendarMonth(date.getMonth())
                        setCalendarYear(date.getFullYear())
                      } else {
                        const today = new Date()
                        setCalendarMonth(today.getMonth())
                        setCalendarYear(today.getFullYear())
                      }
                      setShowCalendar(!showCalendar)
                    }}
                  />
                  {showCalendar && (
                    <div className="calendar-popup">
                      <div className="calendar-header">
                        <button
                          type="button"
                          className="calendar-nav-button"
                          onClick={() => navigateMonth('prev')}
                          aria-label="Previous month"
                        >
                          ‹
                        </button>
                        <div className="calendar-month-year">
                          {monthNames[calendarMonth]} {calendarYear}
                        </div>
                        <button
                          type="button"
                          className="calendar-nav-button"
                          onClick={() => navigateMonth('next')}
                          aria-label="Next month"
                        >
                          ›
                        </button>
                      </div>
                      <div className="calendar-weekdays">
                        {dayNames.map(day => (
                          <div key={day} className="calendar-weekday">{day}</div>
                        ))}
                      </div>
                      <div className="calendar-days">
                        {renderCalendar().map((day, index) => (
                          <button
                            key={index}
                            type="button"
                            className={`calendar-day ${!day ? 'empty' : ''} ${isToday(day) ? 'today' : ''} ${isSelected(day) ? 'selected' : ''}`}
                            onClick={() => day && selectDate(day)}
                            disabled={!day}
                          >
                            {day}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="priority" className="form-label">Priority</label>
                <select
                  id="priority"
                  className="form-select"
                  value={priority}
                  onChange={(e) => setPriority(e.target.value)}
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                </select>
              </div>
            </div>

            <button className="add-button-large" onClick={addToDo}>
              Add Task
            </button>
          </div>
        </div>

        <div className="ToDo-list">
          {sortedToDos.length === 0 ? (
            <div className="empty-state">
              No ToDos yet. Add one above!
            </div>
          ) : (
            sortedToDos.map((ToDo, index) => (
              <div
                key={ToDo.id}
                draggable
                onDragStart={(e) => handleDragStart(e, index)}
                onDragOver={(e) => handleDragOver(e, index)}
                onDragLeave={handleDragLeave}
                onDrop={(e) => handleDrop(e, index)}
                onDragEnd={handleDragEnd}
                className={`ToDo-item ${ToDo.completed ? 'completed' : ''} ${draggedItem === index ? 'dragging' : ''} ${dragOverIndex === index ? 'drag-over' : ''}`}
                style={{
                  backgroundColor: ToDo.priority ? getPriorityBackgroundColor(ToDo.priority) : 'var(--bg-secondary)',
                  cursor: 'move'
                }}
              >
                <input
                  type="checkbox"
                  className="ToDo-checkbox"
                  checked={ToDo.completed}
                  onChange={() => toggleToDo(ToDo.id)}
                  onClick={(e) => e.stopPropagation()}
                  onMouseDown={(e) => e.stopPropagation()}
                />
                <div className="ToDo-content">
                  <span className="ToDo-text">{ToDo.text}</span>
                  <div className="ToDo-meta">
                    {ToDo.dueDate && (
                      <span className="ToDo-due-date">
                        📅 {formatDate(ToDo.dueDate)}
                      </span>
                    )}
                    {ToDo.priority && (
                      <span
                        className="ToDo-priority"
                        style={{
                          backgroundColor: getPriorityColor(ToDo.priority) + '20',
                          color: getPriorityColor(ToDo.priority),
                          borderColor: getPriorityColor(ToDo.priority)
                        }}
                      >
                        {ToDo.priority.charAt(0).toUpperCase() + ToDo.priority.slice(1)}
                      </span>
                    )}
                  </div>
                </div>
                <button
                  className="delete-button"
                  onClick={(e) => {
                    e.stopPropagation()
                    deleteToDo(ToDo.id)
                  }}
                  onMouseDown={(e) => e.stopPropagation()}
                  aria-label="Delete To Do"
                >
                  ×
                </button>
              </div>
            ))
          )}
        </div>

        {completedToDosCount > 0 && (
          <button className="clear-completed" onClick={clearCompleted}>
            Clear Completed ({completedToDosCount})
          </button>
        )}

        <div className="ToDo-stats">
          <span>{activeToDosCount} {activeToDosCount === 1 ? 'item' : 'items'} left</span>
        </div>
      </div>

      <div className="walking-cat">
        <div className="cat-wrapper">
          <img
            src="/jumpingcat.gif"
            alt="Jumping pixel cat"
            className="pixel-cat"
          />
        </div>
      </div>
    </div>
  )
}

export default App
