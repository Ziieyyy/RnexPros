// Page Inspection Tool for Job Creation Page
// Run this in your browser console at http://localhost:8080/jobs/create

(function() {
    function inspectPage() {
        console.log('🔍 Inspecting Job Creation Page...\n');
        
        // Check if we're on the right page
        console.log('1. Current Page:');
        console.log('   URL:', window.location.href);
        console.log('   Title:', document.title);
        
        // Check for React components
        console.log('\n2. Page Structure:');
        const mainContent = document.querySelector('.space-y-6');
        if (mainContent) {
            console.log('✅ Main content container found');
            console.log('   Classes:', mainContent.className);
        } else {
            console.log('❌ Main content container NOT found');
        }
        
        // Check for form elements
        console.log('\n3. Form Elements:');
        const form = document.querySelector('form');
        if (form) {
            console.log('✅ Form found');
            console.log('   Action:', form.action);
            console.log('   Method:', form.method);
        } else {
            console.log('❌ Form NOT found');
        }
        
        // Check for input fields
        const inputs = document.querySelectorAll('input, textarea');
        console.log(`\n4. Input Fields (${inputs.length} found):`);
        inputs.forEach((input, index) => {
            console.log(`   ${index + 1}. ${input.type || 'textarea'} - ${input.placeholder || 'no placeholder'}`);
        });
        
        // Check for buttons
        const buttons = document.querySelectorAll('button');
        console.log(`\n5. Buttons (${buttons.length} found):`);
        buttons.forEach((button, index) => {
            console.log(`   ${index + 1}. ${button.textContent.trim() || 'no text'} - ${button.className}`);
        });
        
        // Check for error messages
        console.log('\n6. Error Messages:');
        const errorElements = document.querySelectorAll('.text-destructive, .error, [class*="error"]');
        if (errorElements.length > 0) {
            errorElements.forEach((el, index) => {
                console.log(`   ${index + 1}. ${el.textContent.trim()}`);
            });
        } else {
            console.log('   No error messages found');
        }
        
        // Check for loading states
        console.log('\n7. Loading States:');
        const loadingElements = document.querySelectorAll('[loading], .loading, [class*="loading"]');
        if (loadingElements.length > 0) {
            console.log(`   ${loadingElements.length} loading elements found`);
        } else {
            console.log('   No loading elements found');
        }
        
        // Check for disabled elements
        console.log('\n8. Disabled Elements:');
        const disabledElements = document.querySelectorAll('[disabled]');
        if (disabledElements.length > 0) {
            disabledElements.forEach((el, index) => {
                console.log(`   ${index + 1}. ${el.tagName} - ${el.textContent.trim() || 'no text'}`);
            });
        } else {
            console.log('   No disabled elements found');
        }
        
        // Check for role-specific content
        console.log('\n9. Role-Specific Content:');
        const accessDenied = document.querySelector('[class*="destructive"]');
        if (accessDenied) {
            console.log('⚠️  Access denied message found - you may not have Main-Contractor role');
            console.log('   Content:', accessDenied.textContent.trim());
        } else {
            console.log('   No access denied messages found');
        }
        
        // Check for JavaScript errors
        console.log('\n10. Console Errors:');
        // This would require monitoring, but we can check for common issues
        if (typeof window.supabase === 'undefined') {
            console.log('❌ Supabase client not available');
        } else {
            console.log('✅ Supabase client available');
        }
        
        if (typeof window.React === 'undefined') {
            console.log('ℹ️  React not directly accessible (this is normal)');
        }
        
        console.log('\n🏁 Page inspection complete!');
        console.log('\n💡 Next steps:');
        console.log('1. Run debugJobCreation() for detailed backend debugging');
        console.log('2. Check browser console for any JavaScript errors');
        console.log('3. Verify you are logged in as Main-Contractor');
        console.log('4. Try filling out the form and submitting to see the error');
    }
    
    // Make it available globally
    window.inspectPage = inspectPage;
    console.log('✅ Page inspection tool loaded. Run inspectPage() to inspect the current page.');
    
    // Auto-run inspection
    console.log('🔍 Auto-inspecting page...');
    setTimeout(inspectPage, 500);
})();