Feature: The list is the same everywhere
  The list is stored in a private GitHub repo. Every device keeps a copy, so it also works without signal.

  Background:
    Given it is "2026-12-14 10:00"
    And a phone and a computer that share the list

  Scenario: An action written on the phone shows up on the computer
    When the phone writes down "Skicka offerten"
    And the phone syncs
    And the computer syncs
    Then the computer shows "Skicka offerten"

  Scenario: Written without signal, sent when the signal is back
    Given the phone has no signal
    When the phone writes down "Skicka offerten"
    And the phone syncs
    Then the phone shows "Skicka offerten"
    And the phone says it has something unsent
    When the phone has signal again
    And the phone syncs
    And the computer syncs
    Then the computer shows "Skicka offerten"
    And the phone says everything is sent

  Scenario: Unsent actions survive the app being closed
    Given the phone has no signal
    When the phone writes down "Skicka offerten"
    And the phone is restarted
    And the phone has signal again
    And the phone syncs
    And the computer syncs
    Then the computer shows "Skicka offerten"

  Scenario: Both write at the same time
    When the phone writes down "Från mobilen"
    And the computer writes down "Från datorn"
    And both sync at once
    And the phone syncs
    And the computer syncs
    Then the phone shows "Från datorn, Från mobilen"
    And the computer shows "Från datorn, Från mobilen"

  Scenario: Different changes to the same action are both kept
    Given the phone writes down "Skicka offerten"
    And the phone syncs
    And the computer syncs
    When the phone stars "Skicka offerten"
    And the computer changes the title "Skicka offerten" to "Skicka offerten till Eva"
    And both sync at once
    And the phone syncs
    And the computer syncs
    Then "Skicka offerten till Eva" is starred on the phone
    And "Skicka offerten till Eva" is starred on the computer

  Scenario: A removed action does not come back from the other device
    Given the phone writes down "Skicka offerten"
    And the phone syncs
    And the computer syncs
    When the phone removes "Skicka offerten"
    And the phone syncs
    And the computer syncs
    Then the computer shows ""
    When the phone undoes
    And the phone syncs
    And the computer syncs
    Then the computer shows "Skicka offerten"

  Scenario: The key has expired
    Given the phone writes down "Skicka offerten"
    When the key stops working
    And the phone syncs
    Then the phone asks for a new key
    And the phone shows "Skicka offerten"

  Scenario: The list disappearing from GitHub does not empty the phone
    Given the phone writes down "Skicka offerten"
    And the phone syncs
    When the list is gone from GitHub
    And the phone syncs
    Then the phone asks for a new key
    And the phone shows "Skicka offerten"

  Scenario: Nothing written yet is not an error
    When the phone syncs
    And the phone is restarted
    And the phone syncs
    Then the phone says everything is sent
